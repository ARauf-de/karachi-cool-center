import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import { useT } from "../../i18n/I18nContext";
export default function NotFound() {
  const t = useT();
  return (
    <section className="grid min-h-[80dvh] place-items-center bg-ink-950 px-6 pt-24 text-center text-white">
      <div><p className="font-display text-8xl font-extrabold text-frost-400"><span dir="ltr" className="num">404</span></p><h1 className="mt-2 text-2xl font-bold">{t("This page is out of order")}</h1><p className="mt-2 text-white/60">{t("The page you’re looking for doesn’t exist.")}</p><Button as={Link} to="/" className="mt-8">{t("Back to home")}</Button></div>
    </section>
  );
}
