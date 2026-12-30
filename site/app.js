// Language: Portuguese for Portuguese browsers, English for everyone else.
// ?lang=pt or ?lang=en forces one, so a link can be shared in either.
// A file of its own, so the CSP stays script-src 'self'.
const WORDS = {
  pt: {
    title: "Kiwi Init | Software sob medida",
    talk: "Fale com a gente",
    hero: "Software feito para o seu jeito de trabalhar.",
    heroSub: "Apps, sites, automações e sistemas, feitos sob encomenda.",
    apps: "Apps e sites",
    appsSub: "As telas que seus clientes e sua equipe usam todo dia.",
    auto: "Automação",
    autoSub: "O trabalho que alguém repete todo dia passa a se fazer sozinho.",
    systems: "Sistemas integrados",
    systemsSub: "Suas ferramentas trabalhando com os mesmos dados, e com IA onde ela ajuda de verdade.",
    contact: "Conte o que você precisa.",
    write: "Mandar um e-mail",
  },
  en: {
    title: "Kiwi Init | Custom software",
    talk: "Talk to us",
    hero: "Software made for the way you work.",
    heroSub: "Apps, websites, automations and systems, built to order.",
    apps: "Apps and websites",
    appsSub: "The screens your customers and your team use every day.",
    auto: "Automation",
    autoSub: "The work someone repeats every day starts doing itself.",
    systems: "Connected systems",
    systemsSub: "Your tools working from the same data, with AI where it truly helps.",
    contact: "Tell us what you need.",
    write: "Email us",
  },
};

function setLanguage(lang) {
  const words = WORDS[lang];
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
  document.title = words.title;
  for (const el of document.querySelectorAll("[data-i18n]")) {
    el.textContent = words[el.dataset.i18n];
  }
  for (const b of document.querySelectorAll("button[data-lang]")) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  }
}

const asked = new URLSearchParams(location.search).get("lang");
let saved = null;
try {
  saved = localStorage.getItem("lang");
} catch {}
const browser = (navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en";
setLanguage(WORDS[asked] ? asked : WORDS[saved] ? saved : browser);

for (const button of document.querySelectorAll("button[data-lang]")) {
  button.addEventListener("click", () => {
    setLanguage(button.dataset.lang);
    try {
      localStorage.setItem("lang", button.dataset.lang);
    } catch {}
  });
}
