# Doodh Diary

A local buffalo milk register for one dairy shop. Record farmer deliveries, absences, daily purchase rates and counter sales. Print weekly statements from Monday through Sunday.

## Run locally

Use Java 21, Maven 3.9 and Node.js 22 with npm.

```sh
npm ci
npm run build
mvn package
java -jar target/milk-1.jar
```

Open http://127.0.0.1:8181 and click Save day after entering records. Keep a backup of ledger.json in the working directory. Each day's rate applies to all farmers. A blank entry is unrecorded. Sales minus purchases excludes operating costs and stock adjustments.
