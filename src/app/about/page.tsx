import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="max-w-[680px] mx-auto px-4 md:px-6 pt-10 pb-16 text-center">
      <div className="w-40 h-40 mx-auto rounded-[2rem] overflow-hidden bg-[#657dbb] shadow-[var(--shadow-md)] mb-7">
        <img
          src="/brand/twinkle-logo.jpg"
          alt="Twinkle — Where Love Begins"
          width={160}
          height={160}
          loading="eager"
          decoding="sync"
          className="w-full h-full object-cover"
        />
      </div>
      <h1 className="font-display font-semibold text-3xl md:text-4xl">
        Where Love Begins
      </h1>
      <p className="mt-4 text-[15.5px] text-mute leading-relaxed">
        Twinkle brings together calm, soft everyday essentials for families with
        little ones from newborn to five years across Bangladesh.
      </p>
    </div>
  );
}
