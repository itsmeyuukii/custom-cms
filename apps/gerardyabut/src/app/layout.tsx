import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { draftMode } from "next/headers";
import type { SiteSettings } from "@custom-cms/blocks-gerardyabut";
import { PreviewBar } from "@/components/PreviewBar";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { getSite } from "@/lib/cms";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

// The terminal library's blocks (docs/TERMINAL_BLOCKS_PLAN.md §2).
const terminalMono = JetBrains_Mono({
  variable: "--font-terminal-mono",
  subsets: ["latin"],
  weight: ["400", "600"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

/** The site's settings, or just its name until they're saved. */
async function getSettings(): Promise<SiteSettings> {
  const site = await getSite();
  return site.settings ?? { name: site.name };
}

export async function generateMetadata(): Promise<Metadata> {
  const { name, role } = await getSettings();
  return {
    title: {
      default: role ? `${name}, ${role}` : name,
      template: `%s | ${name}`,
    },
    description: role ? `${name}, ${role}.` : `${name}'s portfolio.`,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Fetched once per render: Next.js memoizes the same fetch across
  // generateMetadata, layouts and pages.
  const settings = await getSettings();
  const { isEnabled: previewing } = await draftMode();

  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${dmSans.variable} ${terminalMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background">
        <SiteNav settings={settings} />
        <main className="flex-1">{children}</main>
        <SiteFooter settings={settings} />
        {previewing && <PreviewBar />}
      </body>
    </html>
  );
}
