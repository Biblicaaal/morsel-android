# Morsel for Android

Morsel is a personal, offline food diary built with React, TypeScript and Capacitor. You can log what you ate, create foods, check daily calorie and nutrient totals, and follow your weight over time. The Android app needs no account, API key or AI subscription.

<p>
  <img src="docs/diary.png" width="255" alt="Sample diary with calorie and macro totals">
  <img src="docs/add.png" width="255" alt="Meal logging options">
</p>

The screenshots use test data. A new diary starts empty.

## First use

1. Install the signed APK on a recent Android phone with an up-to-date Android System WebView. If Android asks, allow the browser or file manager to install this APK. You can turn that permission off again after installation.
2. Open **Goals** and set personal calorie, macro, vitamin and mineral targets. The initial values are examples. This app does not calculate a personalized weight loss plan.
3. Tap **+**, choose a meal and search for food. Adjust the amount and tap **Log**. You can edit or remove an entry by tapping it.
4. In **My foods**, tap **Create food** to build a reusable entry. A saved serving can be expressed in grams, milliliters or servings. Changes to a saved food leave past diary entries intact.
5. Select **All nutrients & vitamins** for a daily breakdown. A dash means no amount is known. An asterisk means a total is missing data for one or more logged foods.
6. Use **Progress** for weekly calories and weigh-ins in kilograms. The calorie average uses logged days only.

## Estimates and limits

- **Ask AI** accepts English food descriptions and questions such as “How many calories in two eggs and a slice of toast?” A quantity parser and MiniLM sentence embeddings match descriptions to USDA foods. The app scales reference nutrients by estimated grams. Commas work well for multiple ingredients. This is a food matcher, so it cannot answer general diet questions.
- **Snap meal** uses CLIP to compare one centered dish with a local set of food descriptions. It proposes a USDA match and a typical serving. Tap the name to change the match. Check portion weight and add any missing sides, sauces or cooking oils. A single photo cannot reliably determine quantities, ingredients or allergens.
- **Scan label** reads English nutrition panels with Tesseract. Crop to a clear, upright single column. Compare every value and serving size against the original label. The parser skips percent Daily Value figures. Leave unknown values blank.
- The app asks for review before logging. Use food packaging and actual weights when accuracy matters. Do not rely on a photo, an estimate or an incomplete daily total for medical decisions.

## Data and privacy

The app stores a single local diary in Capacitor Preferences on Android. The browser preview uses its own local storage. There is no cloud sync, account or analytics service. The models and USDA data are bundled. The app processes images locally and omits them from diary records. A system camera or photo picker may keep its own files. Clearing app data or uninstalling removes the diary. Keep the same signing key for updates.

The lightweight storage model is intended for one user. Long histories rewrite a growing JSON document. A larger deployment would benefit from a database and encrypted export.

## Build

Use Node 22 or newer, npm, curl, JDK 21 and Android SDK platform 35 with build tools 34.0.0, platform tools and accepted SDK licenses. Set ANDROID_HOME and JAVA_HOME. The Gradle wrapper is included.

```sh
npm ci
npm run android
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. The first build downloads two pinned ONNX models totalling about 106 MiB from Hugging Face. The setup script verifies both hashes. The downloaded weights and compiled packages are excluded from Git. Once installed, the APK includes the models locally.

For Android Studio, run `npm run build`, `npx cap sync android` and `npx cap open android`. To release an update, increment versionCode and sign with the original private key. Never commit the keystore or password.

For browser development run `npm run dev`. Camera capture on mobile requires a secure context. The browser version is for previewing and testing, with separate data from the Android app.

## Verification

```sh
npm test
npm run build
npx vite preview --host 127.0.0.1 --port 4190
```

In a second terminal, run `npm run check`. Use an installed Chromium via CHROMIUM or run `npx playwright install chromium`. The test checks persistence, goals, dates, manual foods, AI text matching, OCR on a generated label, weight logs and screen widths. External HTTP requests are blocked. Set DISH_PHOTO to a local image path and EXPECT_MATCH to an optional text pattern to include the photo flow. Run `scripts/check-apk.sh PATH_TO_APK` to rerun those checks with web assets extracted from an APK. This needs unzip, Python 3 and a free local port 4185. The Android instrumented test checks the bundled assets on a connected device.

Before relying on a new device, test one photo capture and one gallery selection in airplane mode, check the estimates, save an entry, then force-close and reopen the app. Very old WebViews and low-memory phones may have trouble running WebAssembly inference.

## Food data and models

The bundled catalog contains 5,281 selected entries from the [USDA FoodData Central survey foods CSV](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip). Values are per 100 g. The project stores 22 nutrient values per reference plus portions. Some common foods have friendlier names or serving assumptions. A match may use a different preparation than the food on your plate.

The checked-in indexes and vocabulary are ready to use. To regenerate them, install numpy, onnxruntime and tokenizers for Python, extract the USDA CSV files into a directory and run `node scripts/models.mjs`. In a separate input directory, put the tokenizer.json from [MiniLM](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9) as mini.json, the tokenizer.json from [CLIP](https://huggingface.co/Xenova/clip-vit-base-patch32/tree/6b7c523703ae26e39be4b03774966f8571c7f523) as clip.json and CLIP's onnx/text_model_quantized.onnx as text.onnx. Run `python scripts/index_foods.py PATH_TO_CSV_DIRECTORY PATH_TO_INPUT_DIRECTORY`. Keep the two indexes, label map and catalog together.

See [notices](public/notices.txt) for model, runtime, font and library credits.
