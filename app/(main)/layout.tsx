import Header from "@/components/header/Header";
import Footer from "@/components/footer/Footer";

export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="force-light flex min-h-screen flex-col bg-brand-cream text-brand-ink">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
