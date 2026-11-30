import { html } from "@inglorious/web"

import { Footer, Header } from "../components/layout.js"
import {
  fill,
  GOOD_REVIEW_MIN_STARS,
  POINTS,
  POOR_REVIEW_MAX_STARS,
  signed,
  TIERS,
} from "../points.js"
import { copy, localeOf, pageHead } from "../site.js"

const APP_URL = import.meta.env.VITE_APP_URL
const STORES = [
  {
    id: "appStore",
    href: "https://apps.apple.com/app/id6830630579",
    // Simple Icons, CC0.
    icon: "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701",
  },
  {
    id: "googlePlay",
    href: "https://play.google.com/store/apps/details?id=it.ingloriouscoderz.vaitu",
    icon: "M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z",
  },
]
const PROFILES = {
  giada: "https://www.instagram.com/giadajoey.studio",
  matteo: "https://www.linkedin.com/in/antonymistretta",
}

export const metadata = (entity) => {
  const { title, description } = copy(entity)
  return {
    title,
    head: pageHead(entity, "/"),
    meta: {
      description,
      "og:title": title,
      "og:description": description,
      "twitter:title": title,
      "twitter:description": description,
    },
  }
}

export const landing = {
  render(entity) {
    const c = copy(entity)
    const lang = `?lang=${localeOf(entity)}`
    return html`
      ${Header.render(entity, "/")}

      <main>
        <section class="hero">
          <p class="eyebrow">${c.eyebrow}</p>
          <h1>${c.headline}</h1>
          <p class="lede">${c.lede}</p>
          <ul class="highlights">
            ${c.highlights.map(
              ({ lead, text }) =>
                html`<li><strong>${lead}</strong> ${text}</li>`,
            )}
          </ul>
          ${renderActions(c, lang)}
          <p class="name">${c.nameOrigin}</p>
        </section>

        <section class="band deep">
          <h2>${c.howTitle}</h2>
          <ol class="steps">
            ${c.steps.map(
              (step) =>
                html`<li>
                  <h3>${step.title}</h3>
                  <p>${step.body}</p>
                </li>`,
            )}
          </ol>
          ${renderPoints(c)}
        </section>

        <section>
          <h2>${c.sidesTitle}</h2>
          <div class="cards">
            ${c.sides.map(
              (side) =>
                html`<article class="card">
                  <h3>${side.title}</h3>
                  <ul>
                    ${side.points.map((point) => html`<li>${point}</li>`)}
                  </ul>
                </article>`,
            )}
          </div>
        </section>

        <section class="band">
          <h2>${c.trustTitle}</h2>
          <ul class="facts">
            ${c.trust.map(
              (fact) =>
                html`<li>
                  <h3>${fact.title}</h3>
                  <p>${fact.body}</p>
                </li>`,
            )}
          </ul>
        </section>

        <section>
          <h2>${c.professionsTitle}</h2>
          <ul class="professions">
            ${c.professions.map((profession) => html`<li>${profession}</li>`)}
          </ul>
          <p class="early"><strong>${c.earlyTitle}</strong> ${c.earlyBody}</p>
        </section>

        <section class="band deep about">
          <h2>${c.aboutTitle}</h2>
          <div class="story">
            <img
              class="portrait"
              src="/images/giada-matteo.webp"
              alt=${c.about.photoAlt}
              width="720"
              height="900"
              loading="lazy"
            />
            <div class="story-text">
              <p>${c.about.intro}</p>
              ${c.about.people.map(
                (person) =>
                  html`<h3>${renderName(person)}</h3>
                    <p>${person.body}</p>`,
              )}
              <h3>${c.about.visionTitle}</h3>
              ${c.about.vision.map((paragraph) => html`<p>${paragraph}</p>`)}
            </div>
          </div>
        </section>

        <section class="band">
          <h2>${c.faqTitle}</h2>
          <div class="faq">
            ${c.faq.map(
              (item) =>
                html`<details>
                  <summary>${item.question}</summary>
                  <p>${fill(item.answer, { ...POINTS, ...TIERS })}</p>
                </details>`,
            )}
          </div>
        </section>

        <section class="closing">
          <h2>${c.closing}</h2>
          ${renderActions(c, lang)}
        </section>
      </main>

      ${Footer.render(entity)}
    `
  },
}

function renderActions(c, lang) {
  return html`
    <div class="actions">
      <a class="cta" href=${`${APP_URL}/${lang}`} target="_blank" rel="noopener"
        >${c.cta}</a
      >
      ${STORES.map(
        ({ id, href, icon }) =>
          html`<a class="store" href=${href} target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d=${icon} />
            </svg>
            <span>
              <small>${c.stores[id].lead}</small>
              ${c.stores[id].name}
            </span>
          </a>`,
      )}
    </div>
  `
}

function renderPoints(c) {
  const stars = {
    perGoodReview: GOOD_REVIEW_MIN_STARS,
    perPoorReview: POOR_REVIEW_MAX_STARS,
  }
  return html`
    <div class="points">
      <div>
        <h3>${c.pointsTitle}</h3>
        <p>${c.pointsBody}</p>
      </div>
      <ul class="rules">
        ${Object.entries(POINTS).map(
          ([key, points]) =>
            html`<li>
              <strong>${signed(points)}</strong>
              ${fill(c.pointsRules[key], { stars: stars[key] })}
            </li>`,
        )}
      </ul>
      <ul class="tiers">
        ${Object.entries(TIERS).map(
          ([tier, points]) =>
            html`<li class=${tier}>
              <strong>${c.tiers[tier]}</strong>
              ${fill(c.tierFrom, { points })}
            </li>`,
        )}
      </ul>
    </div>
  `
}

function renderName({ id, name, title }) {
  const [before, after] = title.split("{{name}}")
  return html`${before}<a href=${PROFILES[id]}>${name}</a>${after}`
}
