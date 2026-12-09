import { nucleus } from "@excom/vite-plugin-nucleus";

// Root *.html files are pages; public/ is served and copied as it is.
export default {
  plugins: [nucleus()],
};
