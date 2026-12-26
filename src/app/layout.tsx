import "./style.css";
import Shell from "../shell";
export const metadata = { title: "Web Local LLM" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Shell />
        {children}
      </body>
    </html>
  );
}
