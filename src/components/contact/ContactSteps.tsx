import styles from './ContactSteps.module.css';

const STEPS = ['入力', '確認', '完了'];

/** 入力 → 確認 → 完了 のどこにいるか */
export function ContactSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className={styles.steps} aria-label="お問い合わせの流れ">
      {STEPS.map((label, i) => {
        const number = i + 1;
        return (
          <li
            key={label}
            className={number === current ? styles.current : number < current ? styles.done : undefined}
            aria-current={number === current ? 'step' : undefined}
          >
            <span className={styles.number} aria-hidden="true">
              {number}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
