import { ElectricalRfqEmail } from "@/components/catalog/ElectricalRfqEmail";
import { blogPathSlug, toMasterBlogSlug } from '@/lib/slug/blog-slug-map';
import { getSiteUrl } from '@/config/site';
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { buildMetadata, blogPostingJsonLd, breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { FaqList } from "@/components/ui/Blocks";
import { Section, SectionHeader } from "@/components/ui/Section";
import { PageShell, ProseCard } from "@/components/public/PageShell";
import { PublicHero, publicCanonical } from "@/components/public/PublicHero";
import { ArPublicSlugNormalize } from "@/components/public/ArPublicSlugNormalize";
import { CtaRow } from "@/components/public/CtaRow";
import { CtaBand } from "@/components/public/CtaBand";
import { getBlogArticleBySlug, getPublishedBlogArticles } from "@/lib/blog/catalog";
import { prisma } from "@/server/db";
import { getGuideBySlug } from "@/lib/catalog";
import { parseBlogBody } from "@/lib/blog/body-blocks";
import { BlogBody } from "@/components/blog/BlogBody";

// Refresh database-backed articles after approved editorial updates, without rebuilding 100k routes.
export const revalidate = 300;

/** Avoid SSG of 100k+ service×estate×city blog pages (Hostinger OOM). */
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const article = await getBlogArticleBySlug(slug, locale);
  if (!article) notFound();
  return buildMetadata({
    locale,
    title: article.t.seoTitle,
    description: article.t.metaDescription,
    path: `/blog/${article.slug}`,
    ogType: "article",
    image: article.heroImage,
    languages: Object.fromEntries(article.availableLocales.map((availableLocale) => [
      availableLocale,
      `${getSiteUrl()}/${availableLocale}/blog/${blogPathSlug(availableLocale, toMasterBlogSlug(slug))}`,
    ])),
    index: true,
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const article = await getBlogArticleBySlug(slug, locale);
  if (!article) notFound();

  const masterSlug = toMasterBlogSlug(slug);
  const isBoqGuide = masterSlug === "electrical-boq-quotation-checklist-uae";
  let projectCta = locale === "en" && masterSlug === "electrical-snagging-handover-checklist" ? {
    title: "Planning electrical snagging or handover support?",
    body: "Share your company, project location, agreed electrical scope, current snag register, available records and target handover date so the team can review the remaining work.",
    quote: "Request an electrical quotation",
  } : locale === "en" && [
    "office-electrical-fit-out-dubai",
    "electrical-testing-commissioning-readiness",
  ].includes(masterSlug) ? {
    title: "Planning an electrical work package?",
    body: "Tell us your company, project location, installation scope, current stage and target dates. Identify available drawings or BOQ documents so the team can review the enquiry.",
    quote: "Request an electrical quotation",
  } : null;

  if (locale === "ar" && masterSlug === "electrical-testing-commissioning-readiness") {
    projectCta = {
      title: "هل تجهّز حزمة أعمال كهربائية للفحص والتسليم؟",
      body: "اذكر اسم شركتك ودورك في المشروع وموقعه في دبي أو الشارقة، وحدد المناطق والسجلات المتاحة والأعمال المتبقية ومسؤوليات الأطراف والموعد المستهدف، ليتمكن الفريق من مراجعة نطاق الطلب.",
      quote: "اطلب عرض سعر للأعمال الكهربائية",
    };
  }

  if (masterSlug === "warehouse-electrical-installation-uae") {
    projectCta = locale === "ar" ? {
      title: "هل تجهّز طلب عرض سعر لأعمال كهرباء مستودع؟",
      body: "اذكر اسم شركتك ودورك في المشروع وموقعه في دبي أو الشارقة. حدّد جدول المعدات ومراجعة مخطط الأرفف والمناطق المتاحة للعمل وقيود الدخول ومسؤوليات الأطراف والموعد المستهدف، ليتمكن الفريق من مراجعة نطاق الطلب.",
      quote: "اطلب عرض سعر لأعمال كهرباء المستودع",
    } : {
      title: "Preparing a warehouse electrical package enquiry?",
      body: "Share your company and project role, Dubai or Sharjah location, equipment schedule, racking-layout revision, available work zones, access restrictions, package responsibilities and target dates so the team can review the scope.",
      quote: "Request a warehouse electrical quotation",
    };
  }

  if (isBoqGuide) {
    projectCta = locale === "ar" ? {
      title: "هل ترغب في تسعير حزمة أعمال كهربائية؟",
      body: "اذكر موقع المشروع ومرجع جدول الكميات وآخر مراجعة له، وحدد المواد التي ستوردها والموعد المطلوب لاستلام العرض. اكتب الملخص في النموذج أو أرسل المخططات وجدول الكميات التي يمكنك مشاركتها عبر البريد الإلكتروني.",
      quote: "اطلب عرض سعر للأعمال الكهربائية",
    } : {
      title: "Ready to price an electrical work package?",
      body: "Include the project location, BOQ reference and revision, materials you will supply, and quotation deadline. Use the form for your summary or email the drawings and BOQ you can share.",
      quote: "Request an electrical package quote",
    };
  }

  const t = await getTranslations("Blog");
  const nav = await getTranslations("Nav");
  const home = await getTranslations("Home");
  const cta = await getTranslations("Cta");

  const related = (await getPublishedBlogArticles(locale))
    .filter((a) => a.slug !== article.slug)
    .filter((a) => a.relatedServiceSlugs.some((service) => article.relatedServiceSlugs.includes(service)))
    .slice(0, 4);

  const relatedServices = await prisma.service.findMany({
    where: { slug: { in: article.relatedServiceSlugs }, status: "active", indexable: true },
    include: { translations: true },
  });

  const relatedDiy = [];
  for (const diySlug of article.relatedDiySlugs.slice(0, 3)) {
    const g = await getGuideBySlug(diySlug, locale);
    if (g) relatedDiy.push(g);
  }

  const ctaLabels = {
    quote: cta("quote"),
    book: cta("book"),
    inspect: cta("inspect"),
    whatsapp: cta("whatsapp"),
    call: cta("call"),
  };

  const usedHeadingIds = new Set<string>();
  const content = parseBlogBody(article.t.body, usedHeadingIds);
  const diyContent = article.t.diySection ? parseBlogBody(article.t.diySection, usedHeadingIds) : null;
  const outline = content.outline;

  return (
    <PageShell
      breadcrumbs={
        <Breadcrumbs
          label={nav("breadcrumb")}
          items={[
            { href: "/", label: nav("home") },
            { href: "/blog", label: t("title") },
            { href: `/blog/${article.slug}`, label: article.t.title },
          ]}
        />
      }
    >
      <ArPublicSlugNormalize locale={locale} preferredSegment={article.slug} />
      <JsonLd
        data={blogPostingJsonLd({
          title: article.t.title,
          description: article.t.metaDescription,
          path: `/blog/${article.slug}`,
          locale,
          image: article.heroImage,
          datePublished: article.publishedAt?.toISOString() || null,
          dateModified: article.updatedAt.toISOString(),
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: article.t.title, path: `/blog/${article.slug}` },
          ],
          locale,
        )}
      />
      {article.t.faq.length ? <JsonLd data={faqJsonLd(article.t.faq)} /> : null}

      <PublicHero locale={locale}
        kicker={article.categories.map((c) => c.label).join(" · ")}
        title={article.t.title}
        lead={article.t.excerpt}
        heroImage={article.heroImage || undefined}
        imageAlt={article.t.imageAlt}
        shareUrl={publicCanonical(locale, `/blog/${article.slug}`)}
        shareLabel={home("share")}
        copiedLabel={home("copied")}
        meta={
          article.publishedAt ? (
            <p>
              {article.publishedAt.toLocaleDateString(locale === "ar" ? "ar-AE" : "en-AE", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
              {article.updatedAt.getTime() - article.publishedAt.getTime() > 86400000 ? (
                <span className="ms-3">{locale === "ar" ? "تم التحديث: " : "Updated: "}{article.updatedAt.toLocaleDateString(locale === "ar" ? "ar-AE" : "en-AE", {year:"numeric",month:"long",day:"numeric"})}</span>
              ) : null}
            </p>
          ) : null
        }
      />

      <Section>
        <article className="mx-auto max-w-3xl">
          {outline.length ? (
            <nav
              aria-label={locale === "ar" ? "محتويات المقال" : "Article contents"}
              className="mb-8 rounded-xl border border-line bg-sand/60 p-4 sm:p-5"
            >
              <p className="text-sm font-semibold text-navy">
                {locale === "ar" ? "محتويات المقال" : "In this article"}
              </p>
              <ol className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-2">
                {outline.map((heading) => (
                  <li key={heading.id}>
                    <a href={`#${heading.id}`} className="hover:text-accent">
                      {heading.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <div className="prose-article"><BlogBody blocks={content.blocks} /></div>
          {diyContent ? (
            <div className="mt-10">
              <ProseCard title={t("diyHelp")}>
                <div className="prose-article"><BlogBody blocks={diyContent.blocks} /></div>
              </ProseCard>
            </div>
          ) : null}
          <div className="mt-10 rounded-xl border border-gold/30 bg-sand p-4 sm:p-5">
            <p className="text-sm font-semibold text-navy">
              {projectCta?.title ?? (locale === "ar" ? "الخطوة التالية" : "Next step")}
            </p>
            <p className="mt-2 text-sm text-muted">
              {projectCta?.body ?? (locale === "ar"
                ? "إذا احتجت مساعدة مهنية، اطلب عرض سعر مع الصور وملاحظات الوصول."
                : "If you need professional help, request a quote with photos and access notes.")}
            </p>
            <div className="mt-4">
              <Link
                href="/get-a-quote"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
              >
                {projectCta?.quote ?? cta("quote")}
              </Link>
              {isBoqGuide && <ElectricalRfqEmail locale={locale} />}
              {isBoqGuide ? (
                <p className="mt-3">
                  <a
                    href={locale === "ar" ? "/downloads/electrical-rfq-ar.txt" : "/downloads/electrical-rfq-en.txt"}
                    download
                    className="text-sm font-medium text-accent underline"
                  >
                    {locale === "ar" ? "تنزيل نموذج ملخص الأعمال الكهربائية (TXT)" : "Download the editable electrical quotation brief (.txt)"}
                  </a>
                </p>
              ) : null}
            </div>
          </div>
        </article>
        <div className="mt-10">
          <CtaRow labels={ctaLabels} />
        </div>
      </Section>

      {article.t.faq.length ? (
        <Section tone="sand">
          <SectionHeader title={t("faq")} />
          <div className="mt-6">
            <FaqList items={article.t.faq} />
          </div>
        </Section>
      ) : null}

      {relatedServices.length || relatedDiy.length ? (
        <Section>
          <div className="grid gap-8 md:grid-cols-2">
            {relatedServices.length ? (
              <div>
                <SectionHeader title={t("relatedService")} />
                <ul className="mt-4 space-y-2">
                  {relatedServices.map((s) => {
                    const name = s.translations.find((x) => x.locale === locale)?.name || s.slug;
                    return (
                      <li key={s.slug}>
                        <Link href={`/${s.slug}`} className="text-sm font-medium text-accent">
                          {name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            {relatedDiy.length ? (
              <div>
                <SectionHeader title={t("relatedDiy")} />
                <ul className="mt-4 space-y-2">
                  {relatedDiy.map((g) => (
                    <li key={g.slug}>
                      <Link href={`/diy/${g.slug}`} className="text-sm font-medium text-accent">
                        {g.t.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </Section>
      ) : null}

      {related.length ? (
        <Section tone="sand">
          <SectionHeader title={t("related")} />
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {related.map((a) => (
              <li key={a.slug} className="rounded-xl border border-line bg-white p-4">
                <Link href={`/blog/${a.slug}`} className="font-medium text-navy">
                  {a.title}
                </Link>
                <p className="mt-2 text-sm text-muted line-clamp-2">{a.excerpt}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <CtaBand
        title={projectCta?.title ?? t("ctaTitle")}
        body={projectCta?.body ?? t("ctaBody")}
        quote={projectCta?.quote ?? home("ctaQuote")}
        ai={home("ctaAi")}
        whatsapp={cta("whatsapp")}
        aiHref={`/${locale}#alnajah-ai`}
      />
    </PageShell>
  );
}
