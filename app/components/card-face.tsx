// 결과 카드와 같은 모양(4:5, 밤하늘 + 금색)을 화면에서 미리 보여 주는 카드 한 장.
// 글자 크기는 카드 너비 기준(cqw)이라 카드가 작아져도 비율이 그대로다.
export function CardFace({
  handle,
  title,
  body,
  index,
  total,
}: {
  handle: string;
  title: string;
  body?: string;
  index: number;
  total: number;
}) {
  return (
    <figure className="card @container relative overflow-hidden rounded-2xl">
      <div className="absolute inset-0 flex flex-col p-[7cqw]">
        <span className="text-[4.2cqw] text-moon/75">{handle}</span>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="font-serif text-[8.6cqw] font-bold leading-snug whitespace-pre-line text-moon">
            {title}
          </p>
          {body ? (
            <>
              <span
                className="my-[5cqw] h-px w-[10cqw] bg-gold/60"
                aria-hidden
              />
              <p className="text-[4.8cqw] leading-snug text-moon/85">{body}</p>
            </>
          ) : null}
        </div>
        <span className="sr-only">{`${total}장 중 ${index + 1}번째`}</span>
        <div className="flex gap-[1.4cqw]" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`h-[1.4cqw] rounded-full ${i === index ? "w-[5cqw] bg-gold" : "w-[1.4cqw] bg-moon/30"}`}
            />
          ))}
        </div>
      </div>
    </figure>
  );
}
