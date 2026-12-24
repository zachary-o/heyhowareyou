import { buildPublicPageMetadata } from "@/lib/site"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Tips & Advice",
  description:
    "The honest truth about dating apps. How to write Tinder, Hinge, and Bumble openers that actually get replies, and why your profile matters just as much.",
  path: "/tips",
})

export default function TipsPage() {
  return (
    <div className="relative z-10 w-full max-w-2xl p-4">
      <h1
        className="text-3xl font-bold text-white mb-2"
        style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.03em" }}
      >
        Tips &amp; Advice
      </h1>
      <p className="text-white/30 text-sm mb-10">
        The honest truth about dating apps
      </p>

      <div className="flex flex-col gap-10 text-white/60 text-sm leading-relaxed">
        <section>
          <h2
            className="text-white/80 text-xl font-bold mb-3"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            A great opener is not a magic pill 💊
          </h2>
          <p className="mb-3">
            Let&apos;s be real. A killer first message can spark a conversation
            - but it won&apos;t save a weak profile. Think of your opener as the
            door. You still need something worth walking into.
          </p>
          <p>
            Dating apps are visual first. Before anyone reads your message, a
            split-second judgment has already been made based on your photos,
            your name, and your bio. If those are weak, even the most clever
            opener won&apos;t get a reply.
          </p>
        </section>

        <div className="h-px bg-white/5" />

        <section>
          <h2
            className="text-white/80 text-xl font-bold mb-3"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Why openers still matter 📩
          </h2>
          <p className="mb-3">
            That said - your opener is the first thing the other person actually
            reads from <em>you</em>. It&apos;s your personality in one message.
            It signals whether you&apos;re interesting, creative, and worth
            their time.
          </p>
          <p className="mb-3">
            Most people send &ldquo;Hey&rdquo; or &ldquo;Hey, how are
            you?&rdquo; or generic compliments. Those get ignored. A specific,
            curious, well-crafted message stands out immediately - even on a
            mediocre profile.
          </p>
          <p>
            A good opener buys you attention. What you do with that attention is
            up to you.
          </p>
        </section>

        <div className="h-px bg-white/5" />

        <section>
          <h2
            className="text-white/80 text-xl font-bold mb-3"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            The full picture 🖼️
          </h2>
          <p className="mb-4">
            If you want real results on dating apps, think of it as a system -
            every part needs to work together:
          </p>

          <div className="flex flex-col gap-4">
            <div className="px-4 py-4 rounded-xl border border-white/10 bg-white/3">
              <p className="text-white/70 font-semibold mb-1">
                📸 Photos - the most important thing
              </p>
              <p>
                Use high quality, well-lit photos. Have at least one clear face
                shot, one full body, and one doing something interesting. No
                group photos as your main. Smile.
              </p>
            </div>

            <div className="px-4 py-4 rounded-xl border border-white/10 bg-white/3">
              <p className="text-white/70 font-semibold mb-1">
                📝 Bio - short and specific
              </p>
              <p>
                Don&apos;t write an essay. Two or three lines that show
                personality and give the other person something to respond to.
                Avoid clichés like &ldquo;love to laugh&rdquo; or &ldquo;looking
                for my partner in crime.&rdquo;
              </p>
            </div>

            <div className="px-4 py-4 rounded-xl border border-white/10 bg-white/3">
              <p className="text-white/70 font-semibold mb-1">
                💬 Opener - that&apos;s where we come in
              </p>
              <p className="mb-2">
                Reference something specific from their profile. Ask an
                open-ended question. Be curious, not desperate. The goal is a
                reply - not a marriage proposal.
              </p>
              <p className="text-white/40">
                Our AI is calibrated on real dating app openers and proven
                conversation patterns - so when it scores your message, it knows
                what actually gets replies.
              </p>
            </div>
          </div>
        </section>

        <div className="h-px bg-white/5" />

        <section>
          <h2
            className="text-white/80 text-xl font-bold mb-3"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            The bottom line
          </h2>
          <p>
            Use this tool to sharpen your openers. But also invest in your
            photos, your bio, and most importantly - yourself. Dating apps are
            just a reflection of who you are. The better you get, the better
            your results will be.
          </p>
        </section>
        <Link
          href="/"
          className="inline-block mt-6 text-md font-extrabold transition-colors px-3 py-2 rounded-lg text-white text-center"
          style={{ background: "var(--accent-gradient)" }}
        >
          Check my opener →
        </Link>
      </div>
    </div>
  )
}
