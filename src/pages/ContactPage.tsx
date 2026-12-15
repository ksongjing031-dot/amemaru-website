import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { ContactConfirm } from '../components/contact/ContactConfirm';
import { ContactForm } from '../components/contact/ContactForm';
import { ContactSteps } from '../components/contact/ContactSteps';
import { releaseImage, type PreparedImage } from '../components/contact/prepareImage';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { getAnnouncedFloors, getReleasedFloorDetails, getSiteContent } from '../data/api';
import {
  attachmentNames,
  buildInquiryPayload,
  EMPTY_FORM,
  generateInquiryId,
  isInquiryCategory,
  validateInquiryForm,
  type InquiryForm,
} from '../data/inquiry';
import { SEND_RESULT_KEY, sendErrorMessage, sendInquiry, type SendResult } from '../data/inquirySender';
import { useData } from '../data/useData';
import { isFirebaseConfigured } from '../lib/config';
import { safeSession, safeStorage } from '../lib/text';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';

const DRAFT_KEY = 'amemaru:contact:draft';
const LAST_SENT_KEY = 'amemaru:contact:lastSentAt';
/** 送信してから、次に送れるまでの時間 */
const COOLDOWN_MS = 60_000;
const OTHER_LOCATION = 'その他';
const DEFAULT_REPLY_HELP = '運営からの返信が必要なときに入力してください。';

const canSend = isFirebaseConfigured || import.meta.env.MODE === 'mock';

/** 書きかけの内容（同じタブで再読み込みしても消えないように。画像は残らない） */
function loadDraft(category: string | null): InquiryForm {
  const draft: Record<string, unknown> = { ...EMPTY_FORM };
  try {
    const saved = JSON.parse(safeSession.get(DRAFT_KEY) ?? 'null') as Record<string, unknown> | null;
    if (saved && typeof saved === 'object') {
      for (const key of Object.keys(EMPTY_FORM) as Array<keyof InquiryForm>) {
        if (typeof saved[key] === typeof EMPTY_FORM[key]) draft[key] = saved[key];
      }
    }
  } catch {
    // 読めなければ空から始める
  }
  if (!isInquiryCategory(draft.category)) draft.category = '';
  if (isInquiryCategory(category)) draft.category = category;
  return draft as unknown as InquiryForm;
}

/** 「発生場所」の選択肢にする、解放済みの階 */
async function loadReleasedFloorLabels(): Promise<string[]> {
  const floors = await getAnnouncedFloors();
  const details = await getReleasedFloorDetails(floors);
  return [...details.entries()]
    .sort(([a], [b]) => a - b)
    .map(([number, detail]) => `${number}階 ${detail.name ?? ''}`.trim());
}

export default function ContactPage() {
  usePageMeta('お問い合わせ', 'AMEMARU: LOST CONNECTION の運営へのお問い合わせ。不具合や迷惑行為の報告、ゲームについての質問など。');
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState<InquiryForm>(() => loadDraft(searchParams.get('category')));
  const [images, setImages] = useState<PreparedImage[]>([]);
  const [honeypot, setHoneypot] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [waitUntil] = useState(() => Number(safeStorage.get(LAST_SENT_KEY) ?? 0) + COOLDOWN_MS);
  const [now, setNow] = useState(() => Date.now());

  const contact = useData('siteContent/contact', () => getSiteContent('contact'));
  const floors = useData('contact/releasedFloors', loadReleasedFloorLabels);

  const errors = validateInquiryForm(form);
  const isValid = Object.keys(errors).length === 0;
  const step = (location.state as { step?: string } | null)?.step === 'confirm' && isValid ? 'confirm' : 'form';
  const waitSeconds = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  // 書きかけの内容を残す
  useEffect(() => {
    safeSession.set(DRAFT_KEY, JSON.stringify(form));
  }, [form]);

  // 続けて送れるまでの秒数を数える
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= waitUntil) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [waitUntil]);

  // ページを離れるときに、画像のプレビュー用のURLを片付ける
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => () => imagesRef.current.forEach(releaseImage), []);

  // 入力と確認を切り替えたら、ページの上に戻る
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const contactData = contact.status === 'success' ? contact.data : null;
  const extraLocations = (contactData?.extraLocations ?? []).map((name) => name.trim()).filter(Boolean);
  const floorLabels = floors.status === 'success' ? floors.data : floors.status === 'loading' ? null : [];
  const locations =
    floorLabels === null
      ? null
      : [...new Set([...floorLabels, ...extraLocations, OTHER_LOCATION, ...(form.location ? [form.location] : [])])];

  const change = <K extends keyof InquiryForm>(key: K, value: InquiryForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const removeImage = (key: string) => {
    const removed = images.find((image) => image.key === key);
    if (removed) releaseImage(removed);
    setImages((current) => current.filter((image) => image.key !== key));
  };

  const goConfirm = () => {
    if (!isValid) {
      setShowErrors(true);
      setAttempt((n) => n + 1);
      return;
    }
    setSendError(null);
    navigate(`${location.pathname}${location.search}`, { state: { step: 'confirm' } });
  };

  const goBack = () => {
    // 確認画面を直接開いたときは、履歴を戻らずに入力画面にする
    if (location.key === 'default') navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    else navigate(-1);
  };

  const finish = (result: SendResult) => {
    safeStorage.set(LAST_SENT_KEY, String(Date.now()));
    safeSession.remove(DRAFT_KEY);
    safeSession.set(SEND_RESULT_KEY, JSON.stringify(result));
    navigate('/contact/complete', { replace: true, state: result });
  };

  const send = async () => {
    if (sending) return;
    // 人には見えない欄に入力がある＝ロボット。送らずに、完了したように見せる
    if (honeypot.trim()) {
      finish({ id: generateInquiryId(), failedUploads: 0 });
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      const names = attachmentNames(images.map((image) => image.file.type));
      const payload = buildInquiryPayload(form, names);
      const result = await sendInquiry(
        payload,
        images.map((image, i) => ({ name: names[i], file: image.file })),
      );
      finish(result);
    } catch (error) {
      console.error('[contact] 送信できませんでした', error);
      setSendError(sendErrorMessage(error));
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader
        en="CONTACT"
        title="お問い合わせ"
        lead="不具合の報告、迷惑行為の報告、ゲームについての質問などを受け付けています。"
      />
      <div className={`container ${pageStyles.body}`}>
        {!canSend ? (
          <Empty message="お問い合わせフォームは準備中です。" />
        ) : (
          <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
            <ContactSteps current={step === 'form' ? 1 : 2} />
            {step === 'form' ? (
              <>
                {contactData?.intro && (
                  <div style={{ maxWidth: '44rem' }}>
                    <Markdown source={contactData.intro} />
                  </div>
                )}
                <ContactForm
                  form={form}
                  onChange={change}
                  errors={showErrors ? errors : {}}
                  attempt={attempt}
                  images={images}
                  onAddImages={(added) => setImages((current) => [...current, ...added])}
                  onRemoveImage={removeImage}
                  locations={locations}
                  replyToHelp={contactData?.replyToHelp?.trim() || DEFAULT_REPLY_HELP}
                  honeypot={honeypot}
                  onHoneypotChange={setHoneypot}
                  onSubmit={goConfirm}
                />
              </>
            ) : (
              <ContactConfirm
                form={form}
                images={images}
                sending={sending}
                sendError={sendError}
                waitSeconds={waitSeconds}
                onBack={goBack}
                onSend={send}
              />
            )}
          </div>
        )}
      </div>
    </>
  );
}
