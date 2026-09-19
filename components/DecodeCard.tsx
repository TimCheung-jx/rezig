import { CheckIcon } from "@/components/AppIcons";
import type { DecodeResult } from "@/lib/decoder";

export default function DecodeCard({ result }: { result: DecodeResult }) {
  // 需要专业帮助的情形:单独一种安静但明确的样式
  if (result.status === "seek_help") {
    return (
      <section className="wc-card wc-card-warm p-4">
        <span className="wc-sticker">需要专业帮助</span>
        <div className="mt-3 space-y-3 text-sm leading-relaxed whitespace-pre-line text-ink/85">
          {result.message}
        </div>
      </section>
    );
  }

  // 描述太笼统:只显示需要补充的问题
  if (result.status === "need_more_info") {
    return (
      <section className="wc-card p-4">
        <span className="wc-sticker wc-sticker-moss">想先确认几件事</span>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink/85">
          {result.needMoreInfo.map((question) => (
            <li key={question} className="flex gap-2">
              <span className="text-moss">◦</span>
              <span>{question}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="wc-card wc-card-lift p-4">
        <p className="wc-kicker">孩子可能在经历什么</p>
        <ol className="mt-3 space-y-4">
          {result.hypotheses.map((item, index) => (
            <li key={item.text} className="flex gap-3">
              <span className="bullet-icon mt-1">{index + 1}</span>
              <span className="flex-1">
                <span className="book-quote block text-ink/90">
                  {item.text}
                </span>
                <span className="mt-1.5 block text-xs leading-relaxed text-ink/50">
                  依据:{item.basis}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      {result.stage ? (
        <div className="wc-card p-4">
          <p className="wc-section-title">所处阶段</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/85">
            {result.stage}
          </p>
        </div>
      ) : null}

      {result.avoid.length > 0 ? (
        <div className="wc-card p-4">
          <p className="wc-section-title">先别这样做</p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink/80">
            {result.avoid.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="text-ink/30">◦</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {result.try.length > 0 ? (
        <div className="wc-card wc-card-moss p-4">
          <p className="wc-kicker">可以试试</p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink/90">
            {result.try.map((item) => (
              <li key={item} className="flex gap-2.5">
                <span className="bullet-icon mt-0.5">
                  <CheckIcon className="h-3.5 w-3.5" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {result.seekHelp ? (
        <div className="wc-card wc-card-quiet p-4">
          <p className="wc-section-title">什么时候要重视</p>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">
            {result.seekHelp}
          </p>
        </div>
      ) : null}

      {result.helpfulToKnow.length > 0 ? (
        <details className="wc-card wc-card-quiet p-4">
          <summary className="wc-section-title cursor-pointer">
            补充这些会更准
          </summary>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink/70">
            {result.helpfulToKnow.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="text-ink/30">◦</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <p className="px-1 text-xs leading-relaxed text-ink/45">
        以上是根据发展心理学给出的可能性,不是诊断结论。你比任何人都更了解自己的孩子。
      </p>
    </section>
  );
}
