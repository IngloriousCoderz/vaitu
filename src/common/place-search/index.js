import { Combobox } from "@inglorious/ui/combobox"
import { createPlaceSearch, photonPlaces } from "@inglorious/web/places"

import { currentLocale, t } from "../../i18n/index.js"
import { TranslatedCombobox } from "../translated-combobox/index.js"

// Most jobs are in Italy: its places come first.
const ITALY_CENTER = { lat: 42.5, lng: 12.5 }

// Places keep their names as the search gives them: only the Combobox's own
// texts are translated.
const TranslatedPlaceSearch = {
  ...TranslatedCombobox,
  render(entity, api) {
    return Combobox.render(
      {
        ...entity,
        label: entity.label ? t(entity.label) : "",
        hint: entity.hint ? t(entity.hint) : "",
        placeholder: t(entity.placeholder),
        searchPlaceholder: t(entity.searchPlaceholder),
        noOptionsMessage: t(entity.noOptionsMessage),
        loadingMessage: t(entity.loadingMessage),
        formatCreateLabel: (term) => t("combobox.addValue", { term }),
        error: t(entity.error),
      },
      api,
    )
  },
}

export const PlaceSearch = [
  TranslatedPlaceSearch,
  createPlaceSearch({ adapter: photonPlaces(), near: ITALY_CENTER }),
  (type) => ({
    searchChange(entity, searchTerm, api) {
      entity.language = currentLocale()
      type.searchChange(entity, searchTerm, api)
    },
  }),
]
