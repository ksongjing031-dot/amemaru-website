import { Empty } from '../components/ui/Empty';
import { Section } from '../components/ui/Section';
import { StubPage } from './StubPage';

export default function StartPage() {
  return (
    <StubPage
      en="START"
      title="はじめかた"
      description="AMEMARU: LOST CONNECTION を遊べるようになるまでの手順と、MODパックのダウンロード。"
      lead="このページを上から順に進めると、サーバーに入れるようになります。"
    >
      <Section id="download" title="MODパックのダウンロード" en="DOWNLOAD">
        <Empty message="ダウンロードは準備中です。" />
      </Section>
      <Section id="steps" title="遊べるまでの手順" en="STEPS">
        <Empty />
      </Section>
      <Section id="update" title="アップデートのしかた" en="UPDATE">
        <Empty />
      </Section>
      <Section id="faq" title="よくあるトラブル" en="FAQ">
        <Empty />
      </Section>
    </StubPage>
  );
}
