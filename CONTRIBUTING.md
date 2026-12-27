# Contributing · অবদান রাখুন

Use Bangla or English. You can report a stop without writing code. Choose **New issue** and select a bug, feature, route correction or new route. Follow the [code of conduct](CODE_OF_CONDUCT.md). Send vulnerabilities [privately](SECURITY.md).

বাংলা বা ইংরেজিতে লিখুন। কোড না লিখেও ভুল স্টপ জানাতে পারবেন। **New issue** থেকে ত্রুটি, প্রস্তাব, রুট সংশোধন বা নতুন রুট বাছুন। ব্যক্তিগত অবস্থান, ফোন নম্বর ও টিকিটের ছবি বাদ দিন।

## Transport evidence · তথ্য যাচাই

1. Give the district, service, direction, ordered stops and observation date. Identify uncertain stops and differences on the return journey.
2. Link the source and state its reuse terms. Submit a link alone if copying rights are unclear. Keep personal observations separate from official records.
3. Use the [directory update guide](docs/UPDATE_WORKFLOW.md) for official entries. For planner changes, check [source assumptions](docs/MAP_SOURCES.md) and edit [the network](data/bus-network.json). For Dhaka services with directional evidence, follow the [direction review procedure](docs/MAP_SOURCES.md#direction-review).
4. Maintainers check evidence and permissions, test representative journeys, then record the review before merging. Update coverage assertions only when the intended network changes.

জেলা, বাসের নাম, যাত্রার দিক, স্টপের ক্রম, তারিখ ও উৎস দিন। ফেরার পথ ভিন্ন হলে লিখুন। অনুমতি অস্পষ্ট হলে শুধু লিংক দিন। প্রত্যক্ষ অভিজ্ঞতা ও সরকারি তথ্য আলাদা রাখুন।

## Pull requests · কোড জমা

Fork the repository, clone your fork and create a branch from the current release base. Keep one change per pull request. Follow the [setup instructions](README.md), add a regression test and run `npm run check`. Include results and any skipped checks. For UI changes test short screens, Bangla text, keyboard focus and offline reload. Keep runtime assets local and update the service worker list when adding a required asset.

নিজের ফর্কে আলাদা শাখা তৈরি করুন। একবারে একটি পরিবর্তন পাঠান। পরীক্ষা যোগ করে `npm run check` চালান। কীভাবে যাচাই করেছেন লিখুন। নতুন ফাইল যোগ করলে অফলাইনেও চলে কি না দেখুন।

Submit original code and documentation under the [MIT license](LICENSE). Identify separate source permissions for other material in [third-party notices](THIRD_PARTY_NOTICES.md).
