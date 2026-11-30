import PageHero from "../../components/ui/PageHero";
import SectionHead from "../../components/ui/SectionHead";
import ServiceGrid from "../../components/ui/ServiceCards";
import ApplianceRows from "../../components/ui/ApplianceRows";
import ExtraServices from "../../components/ui/ExtraServices";
import { useT } from "../../i18n/I18nContext";

export default function ServicesPage() {
  const t = useT();
  return (
    <>
      <PageHero eyebrow={t("Services")} title={t("Everything we repair, buy and sell")} sub={t("Fridges, ACs, deep freezers, water dispensers and water coolers — repaired at our College Road workshop or at your home in Faisalabad.")} />
      <section className="bg-slate-50 py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t("Appliances")} title={t("See what we fix")} sub={t("Each appliance below is a live 3D model — drag it to look around.")} />
          <ApplianceRows />
        </div>
      </section>
      <section className="bg-white py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t("More from us")} title={t("Home service, used ACs and old-AC purchase")} />
          <ExtraServices />
        </div>
      </section>
      <section className="bg-slate-50 py-16 sm:py-24">
        <div className="container-x">
          <SectionHead eyebrow={t("Service list")} title={t("Repair services")} sub={t("Every repair is different, so the price is quoted after we check the fault — call or WhatsApp for a quick quote.")} />
          <ServiceGrid />
        </div>
      </section>
    </>
  );
}
