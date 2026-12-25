// Domínio público oficial da marca. O fpconnect.tec.br redireciona para cá (configurado no Vercel).
export const SITE_URL = "https://www.opspecta.com.br";

export const LINKEDIN_URL = "https://www.linkedin.com/company/opspecta";

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "OPSPECTA",
      alternateName: "Opspecta",
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/brand/opspecta-logo.png`,
      image: `${SITE_URL}/brand/opspecta-hero.png`,
      description:
        "Documentação dos equipamentos pronta para inspeções: inventário, situação dos laudos e minuta do plano de gerenciamento para clínicas, laboratórios e hospitais.",
      foundingDate: "2025",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Itajaí",
        addressRegion: "SC",
        addressCountry: "BR",
      },
      areaServed: "Worldwide",
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+55-47-99678-9861",
        contactType: "sales",
        availableLanguage: ["Portuguese", "English"],
      },
      sameAs: [LINKEDIN_URL],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "OPSPECTA",
      url: `${SITE_URL}/`,
      inLanguage: "pt-BR",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};
