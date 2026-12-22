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

## Checking the design

`design/` holds the mockups. While developing, open <http://localhost:5173/?sample#/today>
to fill every screen with their example numbers. Sample data is never saved.

## Food data

`src/db/starterFoods.json` comes from USDA FoodData Central (public domain): Foundation
Foods, April 2026, plus SR Legacy for foods missing there. `fdcId` is the USDA number of
each food. Usual portion weights are our own estimates.
