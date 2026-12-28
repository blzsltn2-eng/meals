# Fitness and meal planner

A private, offline-first app for phones. All data stays in the browser on your device.

- `npm run dev`: start the app while developing
- `npm test`: run the tests
- `npm run build`: check types and build into `dist/`

## Where things are

- `src/lib`: calculations, with no screen or database code
- `src/db`: the database and everything that reads or writes it
- `src/pages`: one file per tab
- `src/components`: parts shared between pages
- `src/styles.css`: colours, spacing and all other styling

`design/` holds the mockups the screens are based on.

## Languages

The app is in Hungarian; you can switch to English under Sport, Progress. Every text is written in both
languages where it is used: `tr('Save', 'Mentés')`. Starter foods have a `nameHu` in `starterFoods.json`.

## Recipes from an AI

Recipes → "Recipe from an AI" copies instructions for any AI chat and reads its reply.
The text format, for both recipes and homemade foods, is in `src/lib/recipeText.ts`.

## Putting it online

GitHub Pages hosts the app for free from a public repository. Only the code goes online;
what you log stays on your phone.

1. On github.com, create an empty **public** repository called `meals` (no README).
2. In the repository: Settings → Pages → Source: **GitHub Actions**.
3. In this folder, with your own GitHub name filled in:

   ```
   git remote add origin https://github.com/YOUR-NAME/meals.git
   git push -u origin main
   ```

4. The Actions tab shows the progress. After a few minutes the app is at
   `https://YOUR-NAME.github.io/meals/`

From then on, every push to `main` is tested and published (`.github/workflows/publish.yml`).

On the phone, add the app to the home screen **before** you enter any data. On an iPhone
the home screen app doesn't share its data with Safari.

## Food data

`src/db/starterFoods.json` comes from USDA FoodData Central (public domain): Foundation
Foods, April 2026, plus SR Legacy for foods missing there. `fdcId` is the USDA number of
each food. Usual portion weights are our own estimates.
