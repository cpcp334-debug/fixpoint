import { ElectricalRfqEmail } from "@/components/catalog/ElectricalRfqEmail";
import { serviceQuotationCopy } from "@/lib/catalog/service-quotation-copy";
import { categoryChildCopy } from "@/lib/catalog/category-child-copy";
import { pagePhoto } from "@/lib/catalog/page-photos";
import { editorialImage, editorialImageAlt } from "@/lib/catalog/editorial-images";
import { brandName } from "@/config/site";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { buildApprovedNavTree, getNavCategory, getNavCategoryLocalized, type NavCategory } from "@/lib/catalog/approved-nav";
import { getApprovedCatalogServiceBySlug, getServiceBySlug } from "@/lib/catalog";
import { breadcrumbJsonLd, buildMetadata, faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { ButtonLink } from "@/components/ui/Button";
import { Section, SectionHeader } from "@/components/ui/Section";
import { PageShell } from "@/components/public/PageShell";
import { PublicHero } from "@/components/public/PublicHero";
import { CtaBand } from "@/components/public/CtaBand";
import { CategoryChildGrid } from "@/components/catalog/CategoryChildGrid";
import { TopElectricalServices } from "@/components/catalog/TopElectricalServices";
import { TOP_ELECTRICAL_SLUGS } from "../../../../../prisma/data/electrical-service-copy";
import { listPageHref, PrevNextPagination } from "@/components/ui/PrevNextPagination";
import { serviceHref } from "@/lib/slug/locale-slug";
import { CATEGORY_PAGE_SIZE, categoryPagination, firstCategoryQueryValue, type CategorySearchParams } from "@/lib/catalog/category-pagination";

const CHILD_PAGE_SIZE = CATEGORY_PAGE_SIZE;

const ELECTRICAL_SEARCH_GUIDES = [
  {
    href: "/blog/distribution-board-installation-planning",
    en: {
      queries: ["db installation", "panel installation"],
      label: "Read the distribution board installation planning guide",
    },
    ar: {
      queries: ["تركيب لوحة التوزيع"],
      label: "اقرأ دليل تخطيط تركيب لوحة التوزيع",
    },
  },
  {
    href: "/blog/cable-tray-conduit-coordination",
    en: {
      queries: ["cable tray", "conduit"],
      label: "Read the cable tray and conduit coordination guide",
    },
    ar: {
      queries: ["حوامل الكابلات", "مسارات الكابلات", "مواسير الكهرباء"],
      label: "اقرأ دليل تنسيق حوامل الكابلات والمواسير",
    },
  },
];

function categoryPageIntro(cat: NavCategory, locale: string) {
  if (cat.slug !== "electrical") return getNavCategoryLocalized(cat, locale);
  return locale === "ar" ? {
    name: "خدمات الكهرباء ومقاولات الباطن",
    description: "اطلب عرض سعر لحزمة أعمال كهربائية في دبي أو الشارقة استناداً إلى المخططات وجدول الكميات، أو تصفّح خدمات فحص الكهرباء وصيانتها وإصلاح الأعطال.",
  } : {
    name: "Electrical Services and Subcontract Packages",
    description: "Request a quote for an electrical work package in Dubai or Sharjah using your drawings and BOQ, or browse electrical inspection, maintenance and repair services.",
  };
}

export async function generateStaticParams() {
  return buildApprovedNavTree().map((c) => ({ category: c.slug }));
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; category: string }>;
  searchParams: Promise<CategorySearchParams>;
}) {
  const { locale, category } = await params;
  const cat = getNavCategory(category);
  if (!cat) return {};
  const intro = categoryPageIntro(cat, locale);
  const sp = await searchParams;
  const { page } = categoryPagination(sp.page, cat.children.length);
  const categoryPath = `/services/${cat.slug}`;
  return buildMetadata({
    locale,
    title: `${intro.name} | ${brandName(locale)}`,
    description: intro.description,
    path: firstCategoryQueryValue(sp.q) ? categoryPath : listPageHref(categoryPath, page),
  });
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; category: string }>;
  searchParams: Promise<CategorySearchParams>;
}) {
  const { locale, category } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const cat = getNavCategory(category);
  if (!cat) notFound();

  const t = await getTranslations("Category");
  const nav = await getTranslations("Nav");
  const home = await getTranslations("Home");
  const cta = await getTranslations("Cta");
  const pager = await getTranslations("Pagination");
  const loc = getNavCategoryLocalized(cat, locale);
  const intro = categoryPageIntro(cat, locale);
  const quotationCopy = serviceQuotationCopy(cat.slug, locale, loc.name);

  const anchorPublished = cat.anchorSlug ? Boolean(await getServiceBySlug(cat.anchorSlug, locale)) : false;
  const childrenWithNames = await Promise.all(
    cat.children.map(async (child) => {
      const svc = await getApprovedCatalogServiceBySlug(child.slug === 'water-tank-cleaning-service' ? 'water-tank-cleaning' : child.slug, locale);
      let name = child.nameEn;
      let description = locale === "ar" ? cat.descriptionAr : cat.descriptionEn;
      if (svc) {
        name = svc.t.name || child.nameEn;
        description = svc.t.shortDescription || (locale === "ar" ? cat.descriptionAr : cat.descriptionEn);
      } else if (locale === "ar") {
        name = t("serviceFallback", { slug: child.slug });
      }
      return {
        slug: svc?.slug || child.slug,
        href: serviceHref(locale, svc?.slug || child.slug),
        ...categoryChildCopy(cat.slug, locale, child.slug, { name, description }),
      };
    }),
  );

  const sortedChildren =
    cat.slug === "electrical"
      ? [...childrenWithNames].sort((a, b) => {
          const rank = (slug: string) => {
            const i = TOP_ELECTRICAL_SLUGS.indexOf(slug as (typeof TOP_ELECTRICAL_SLUGS)[number]);
            return i === -1 ? 100 : i;
          };
          return rank(a.slug) - rank(b.slug);
        })
      : childrenWithNames;

  const qParam = firstCategoryQueryValue(sp.q) || undefined;
  const q = qParam?.toLowerCase() || "";
  const filtered = q
    ? sortedChildren.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.slug.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q),
      )
    : sortedChildren;

  const guideLocale = locale === "en" || locale === "ar" ? locale : undefined;
  const guideQuery = q.replace(/\s+/g, " ");
  const guide =
    cat.slug === "electrical" && filtered.length === 0 && guideLocale
      ? ELECTRICAL_SEARCH_GUIDES.find((entry) => entry[guideLocale].queries.includes(guideQuery))
      : undefined;

  const { page, totalPages } = categoryPagination(sp.page, filtered.length);
  const pageItems = filtered.slice((page - 1) * CHILD_PAGE_SIZE, page * CHILD_PAGE_SIZE);
  const categoryPath = `/services/${cat.slug}`;

  const aeo = [
    ...(cat.slug === "electrical" ? [
      {
        q: locale === "ar" ? "ما المعلومات المطلوبة لطلب عرض سعر لحزمة أعمال كهربائية؟" : "What information should an electrical work-package enquiry include?",
        a: locale === "ar"
          ? "اذكر موقع المشروع في دبي أو الشارقة، ونطاق الأعمال، والمرحلة الحالية، والمواعيد المستهدفة، وترتيبات الدخول إلى الموقع. حدد مراجعة المخططات وجدول الكميات، والأعمال القائمة التي ستبقى، والأعمال الجديدة المطلوبة، والقرارات غير المحسومة. يراجع الفريق النطاق والتوفر قبل تأكيد عرض السعر."
          : "Include the Dubai or Sharjah project location, scope, current stage, target dates and site-access arrangements. Identify the drawing and BOQ revision, existing work to retain, new work required and unresolved decisions. The team reviews scope and availability before confirming a quotation.",
      },
      {
        q: locale === "ar" ? "كيف أوضح مسؤوليات المواد والاستثناءات في طلب عرض السعر؟" : "How should I specify materials and exclusions in the enquiry?",
        a: locale === "ar"
          ? "حدد لكل بند من يورد المواد ومن يركبها، واذكر متطلبات الاختبار والتسليم. وضح مسؤوليات المخططات والتقديمات والموافقات والدخول إلى الموقع والأعمال المستثناة. لا تفترض أن عرض التركيب يشمل جميع المواد أو الإجراءات؛ يجب تأكيد المسؤوليات والاستثناءات في العرض المكتوب."
          : "For each item, identify who supplies materials and who installs them, and state the testing and handover requirements. Clarify responsibility for drawings, submissions, approvals, site access and excluded work. Do not assume an installation price includes every material or process; confirm responsibilities and exclusions in the written quotation.",
      },
      {
        q: locale === "ar" ? "هل يمكن رفع المخططات وجدول الكميات في نموذج عرض السعر؟" : "Can I upload drawings and a BOQ in the quotation form?",
        a: locale === "ar"
          ? "لا يتيح نموذج عرض السعر رفع ملفات حالياً. اذكر مراجع المستندات وأرقام مراجعاتها في النموذج، أو استخدم رابط البريد الإلكتروني لطلب عرض سعر وأرفق الملفات التي يمكنك مشاركتها. إرسال الطلب لا يؤكد السعر أو الموعد أو قبول نطاق الأعمال."
          : "The quotation form currently has no file upload. List the document references and revisions in the form, or use the electrical RFQ email link to attach files you can share. Submitting a request does not confirm a price, appointment or acceptance of the work scope.",
      },
      {
        q: locale === "ar" ? "ماذا أذكر إذا كانت الكميات أو المواعيد غير محسومة؟" : "What should I include if quantities or dates are still provisional?",
        a: locale === "ar"
          ? "أرسل مراجع المخططات وجدول الكميات المتاحة مع أرقام مراجعاتها وتواريخها. افصل الكميات المؤكدة عن التقديرية، وحدد البنود التي تحتاج إلى معاينة أو قرار من جهة أخرى. اكتب «يُحدّد لاحقاً» للمواعيد غير المحسومة واذكر الجهة المسؤولة عن تأكيدها. اطلب توضيح الافتراضات والاستثناءات في العرض المكتوب قبل الاتفاق على النطاق والسعر."
          : "Share the available drawing and BOQ references with revision numbers and dates. Separate confirmed quantities from estimates, and identify items that need a survey or another party's decision. Mark undecided dates as ‘to confirm’ and name who will confirm them. Ask for assumptions and exclusions to be stated in the written quotation before agreeing the scope and price.",
      },
      {
        q: locale === "ar" ? "كيف أقارن عروض أسعار الأعمال الكهربائية على أساس موحّد؟" : "How can I compare electrical quotations on the same basis?",
        a: locale === "ar"
          ? "قارن العروض استناداً إلى المخططات ومراجعة جدول الكميات نفسها. راجع الكميات وتوريد المواد والتركيب والاختبار والتسليم وترتيبات الدخول إلى الموقع والاستثناءات بنداً بنداً. افصل الافتراضات والبنود غير المحسومة، واطلب توضيحها كتابةً قبل مقارنة الإجماليات أو الاتفاق على البرنامج الزمني."
          : "Compare quotations against the same drawings and BOQ revision. Check quantities, material supply, installation, testing, handover, site access and exclusions line by line. List assumptions and unresolved items separately, and request written clarification before comparing totals or agreeing the programme.",
      },
    ] : []),
    {
      q: cat.slug === "electrical"
        ? (locale === "ar" ? "ما الأعمال الكهربائية التي يمكنني الاستفسار عنها؟" : "What electrical work can I enquire about?")
        : t("aeoWhatQ", { category: loc.name }),
      a: cat.slug === "electrical"
        ? (locale === "ar"
          ? "يمكنك طلب عرض سعر لحزمة أعمال كهربائية لمشروع في دبي أو الشارقة، أو تصفّح خدمات الفحص والصيانة وإصلاح الأعطال. اذكر متطلبات مشروعك ليتحقق الفريق من نطاق الأعمال المطلوب وإمكانية تنفيذه والتوفر."
          : "You can request an electrical work-package quotation for a Dubai or Sharjah project, or browse inspection, maintenance and repair services. Include your project requirements so the team can confirm the applicable scope and availability.")
        : t("aeoWhatA", { category: loc.name, count: childrenWithNames.length }),
    },
    { q: t("aeoBookQ"), a: t("aeoBookA") },
    {
      q: cat.slug === "electrical"
        ? (locale === "ar" ? "هل يمكنني طلب أعمال كهربائية في دبي أو الشارقة؟" : "Can I request electrical work in Dubai or Sharjah?")
        : t("aeoCoverQ"),
      a: cat.slug === "electrical"
        ? (locale === "ar"
          ? "اذكر الإمارة والمنطقة وموقع المشروع أو اسم المبنى في طلبك، مع نطاق الأعمال والمواعيد المطلوبة. يتحقق الفريق من التغطية والتوفر لهذا المشروع قبل تأكيد العرض؛ وجود صفحة للمنطقة لا يؤكد قبول الأعمال فيها."
          : "Include the emirate, area and project site or building in your enquiry, together with the work scope and required dates. The team checks coverage and availability for that project before confirming a quotation; a location page does not confirm acceptance of work there.")
        : t("aeoCoverA"),
    },
  ];

  return (
    <PageShell
      breadcrumbs={
        <Breadcrumbs
          label={nav("breadcrumb")}
          items={[
            { href: "/", label: nav("home") },
            { href: "/services", label: nav("services") },
            { href: cat.href, label: intro.name },
          ]}
        />
      }
    >
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: nav("home"), path: "/" },
            { name: nav("services"), path: "/services" },
            { name: intro.name, path: cat.href },
          ],
          locale,
        )}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: intro.name,
          description: intro.description,
          numberOfItems: childrenWithNames.length,
        }}
      />
      <JsonLd data={faqJsonLd(aeo.map((x) => ({ q: x.q, a: x.a })))} />

      <PublicHero locale={locale} title={intro.name} lead={intro.description} kicker={loc.childCountLabel} heroImage={pagePhoto("service-category",cat.slug) || editorialImage(null, [cat.slug])} imageAlt={editorialImageAlt(pagePhoto("service-category",cat.slug) || editorialImage(null, [cat.slug]), locale, loc.name)} />

      {cat.slug === "electrical" ? (
        <Section id="electrical-project-enquiry" tone="sand">
          <SectionHeader
            title={locale === "ar" ? "طلب عرض سعر لحزمة أعمال كهربائية" : "Request an electrical work-package quote"}
            lead={locale === "ar"
              ? "للمقاولين الرئيسيين ومقاولي الأعمال الكهروميكانيكية وشركات التجهيز الداخلي في دبي والشارقة: اذكر موقع المشروع ونطاق الأعمال والمرحلة الحالية والموعد المستهدف ومسؤوليات توريد المواد."
              : "For main contractors, MEP contractors and fit-out companies in Dubai and Sharjah: describe the project location, work scope, current stage, target dates and material-supply responsibilities."}
          />
          <p className="mt-3 max-w-2xl text-sm text-muted">
            {locale === "ar"
              ? "اذكر مراجعة المخططات أو جدول الكميات المتاح لديك. أرسل الملخص عبر النموذج أو أرسل المستندات التي يمكنك مشاركتها بالبريد الإلكتروني. يُراجع نطاق العمل والتغطية والتوفر قبل تأكيد العرض."
              : "State which drawing or BOQ revision is available. Use the form for a summary, or email the documents you can share. Scope, coverage and availability are reviewed before a quotation is confirmed."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href="/get-a-quote">
              {locale === "ar" ? "اطلب عرض سعر لمشروع كهربائي" : "Request an electrical project quote"}
            </ButtonLink>
            <ButtonLink href="/en/blog/electrical-boq-quotation-checklist-uae" variant="secondary" external>
              {locale === "ar" ? "قائمة تجهيز طلب عرض السعر وجدول الكميات (بالإنجليزية)" : "Read the BOQ quotation checklist"}
            </ButtonLink>
          </div>
          <ElectricalRfqEmail locale={locale} />
          <p className="mt-4 max-w-2xl text-sm text-muted">
            {locale === "ar"
              ? "هل تجهّز للفحص والتسليم؟ حدّد المناطق والسجلات المتاحة والأعمال المتبقية والجهة المسؤولة عن كل بند قبل طلب تسعير نطاق الإغلاق. "
              : "Preparing for testing and handover? Identify the areas, available records, outstanding work and responsible parties before requesting a close-out scope quotation. "}
            <Link href="/blog/electrical-testing-commissioning-readiness" className="font-medium text-accent underline">
              {locale === "ar"
                ? "اقرأ دليل جاهزية فحص الكهرباء وملف التسليم"
                : "Read the electrical testing and handover readiness guide"}
            </Link>
          </p>
          <p className="mt-4 text-sm text-muted">
            <a
              href={locale === "ar" ? "/downloads/electrical-rfq-ar.txt" : "/downloads/electrical-rfq-en.txt"}
              download
              className="font-medium text-accent underline"
            >
              {locale === "ar" ? "تنزيل ملخص الأعمال الكهربائية ونموذج مقارنة العروض (TXT)" : "Download the electrical brief and quote-comparison worksheet (.txt)"}
            </a>
            {" "}
            {locale === "ar"
              ? "أكمل حقول ملخص المشروع وانسخ الملخص إلى نموذج طلب عرض السعر. يتضمن الملف أيضاً نموذجاً اختيارياً لمقارنة البنود والمراجعات والاستثناءات للاستخدام الداخلي؛ لا ترسل عروض الأسعار السرية الخاصة بموردين آخرين."
              : "Complete the project-brief fields and paste your summary into the quote form. The file also includes an optional worksheet for your internal comparison of items, revisions and exclusions; do not send other suppliers’ confidential quotations."}
          </p>
        </Section>
      ) : null}

      {cat.slug === "electrical" ? (
        <Section>
          <TopElectricalServices
            showCategoryLink={false}
            locale={locale}
            title={t("topElectricalTitle")}
            lead={t("topElectricalLead")}
            cta={home("viewService")}
          />
        </Section>
      ) : null}

      {cat.isCategoryOnlyHub ? (
        <Section>
          <p className="text-sm text-muted">{t("hubNote")}</p>
        </Section>
      ) : cat.anchorSlug && anchorPublished ? (
        <Section>
          <p className="text-sm">
            <Link href={`/${cat.anchorSlug}`} className="font-medium text-accent">
              {t("viewOverview", { name: loc.name })}
            </Link>
          </p>
        </Section>
      ) : null}

      <Section tone="sand">
        <SectionHeader
          title={cat.slug === "electrical"
            ? (locale === "ar" ? "تصفّح خدمات الكهرباء" : "Browse electrical services")
            : t("childrenTitle")}
          lead={cat.slug === "electrical"
            ? (locale === "ar"
              ? `يضم الدليل ${childrenWithNames.length} خدمة كهربائية. افتح صفحة الخدمة للاطلاع على التفاصيل، ثم اطلب تأكيد النطاق والتوفر لمشروعك.`
              : `Browse ${childrenWithNames.length} electrical service entries. Open a service page for details, then ask the team to confirm scope and availability for your project.`)
            : t("childrenLead", { count: childrenWithNames.length })}
        />
        <PrevNextPagination
          currentPage={page}
          totalPages={totalPages}
          previousHref={page > 1 ? listPageHref(categoryPath, page - 1, { q: qParam }) : null}
          nextHref={page < totalPages ? listPageHref(categoryPath, page + 1, { q: qParam }) : null}
          previousLabel={pager("previous")}
          nextLabel={pager("next")}
          pageOfLabel={pager("pageOf", { current: page, total: totalPages })}
        />
        <div className="mt-6">
          <CategoryChildGrid
            items={pageItems}
            searchPlaceholder={cat.slug === "electrical"
              ? (locale === "ar" ? "ابحث عن خدمة كهربائية (مثال: مقبس، تمديدات، فحص)" : "Search electrical services (e.g. socket, wiring, inspection)")
              : t("searchPlaceholder")}
            emptyLabel={cat.slug === "electrical"
              ? (locale === "ar" ? "لا توجد خدمات كهربائية مطابقة." : "No matching electrical services.")
              : t("searchEmpty")}
            cta={home("viewService")}
            query={qParam || ""}
            filterLabel={pager("filter")}
          />
          {guide && guideLocale ? (
            <p className="mt-2 text-sm">
              <Link href={guide.href} className="font-medium text-accent underline">
                {guide[guideLocale].label}
              </Link>
            </p>
          ) : null}
        </div>
        <PrevNextPagination
          currentPage={page}
          totalPages={totalPages}
          previousHref={page > 1 ? listPageHref(categoryPath, page - 1, { q: qParam }) : null}
          nextHref={page < totalPages ? listPageHref(categoryPath, page + 1, { q: qParam }) : null}
          previousLabel={pager("previous")}
          nextLabel={pager("next")}
          pageOfLabel={pager("pageOf", { current: page, total: totalPages })}
        />
      </Section>

      <Section>
        <SectionHeader title={t("aeoTitle")} />
        <div className="mt-6 grid gap-3">
          {aeo.map((block) => (
            <article key={block.q} className="rounded-md border border-line bg-white p-4">
              <h3 className="font-medium text-navy">{block.q}</h3>
              <p className="mt-2 text-sm text-muted">{block.a}</p>
            </article>
          ))}
        </div>
      </Section>

      <CtaBand
        title={quotationCopy?.title ?? home("ctaTitle")}
        body={quotationCopy?.body ?? home("ctaBody")}
        quote={quotationCopy?.quote ?? home("ctaQuote")}
        ai={home("ctaAi")}
        whatsapp={cta("whatsapp")}
      />
    </PageShell>
  );
}
