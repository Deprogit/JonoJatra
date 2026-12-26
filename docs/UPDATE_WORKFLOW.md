# জনযাত্রা (JonoJatra) — তথ্য হালনাগাদ ও দেশব্যাপী সম্প্রসারণ প্রক্রিয়া

এই নথিতে বাংলাদেশের যেকোনো বিভাগ, জেলা, সিটি কর্পোরেশন, পৌরসভা বা উপজেলার গণপরিবহন তথ্য কীভাবে যাচাইযোগ্য উৎসসহ যোগ ও রিলিজের মাধ্যমে হালনাগাদ করতে হবে তা ব্যাখ্যা করা হয়েছে। উৎস যাচাই লগের জন্য [`docs/PROVENANCE_AND_REVIEW.md`](PROVENANCE_AND_REVIEW.md) দেখুন।

## ১. মূল নীতি (Data Integrity & Transparency Rules)

1. **কোনো কাল্পনিক তথ্য নয়:** অনুমান, স্মৃতি বা অনানুষ্ঠানিক ব্লগ থেকে কোনো ভাড়া, রুট, উৎস বা তারিখ যোগ করা যাবে না।
2. **প্রতিটি আইটেমের আলাদা উৎস তথ্য:** প্রতিটি ভাড়া (`fareInfo.entries[]`), রুট (`routes.entries[]`) এবং নির্দেশিকা (`guidanceItems[]`) আইটেমে অবশ্যই থাকতে হবে:
   - উৎস সংস্থা (`sourceOrganizationBn` / `sourceOrganizationEn`)
   - উৎস শিরোনাম (`sourceTitleBn` / `sourceTitleEn`)
   - মূল লিংক (`originalUrl` বা `null`)
   - প্রকাশ/কার্যকর তারিখ (`publicationOrEffectiveDate` বা অজানা হলে `null`)
   - সর্বশেষ যাচাই তারিখ (`lastVerifiedDate` বা সরাসরি যাচাই না হলে `null`)
   - ডেটা হালনাগাদ তারিখ (`lastDataUpdatedDate`, যা `APP_VERSION` থেকে আলাদা)
3. **পুনর্ব্যবহার শর্ত (Reuse Terms) যাচাই বাধ্যতামূলক:** সরকারি পিডিএফ বা চার্ট থেকে ভাড়ার অঙ্ক কপি করার আগে পুনর্ব্যবহারের শর্ত নিশ্চিত করুন। উন্মুক্ত অনুমতি নিশ্চিত না হলে `reuseTermsStatus: "unverified"` বা `"not-cleared"` রেখে `fareInfo.entries: []` রাখুন।
4. **বান্ডেল্ড রিলিজ মডেল:** জনযাত্রা ব্যাকএন্ড-বিহীন অফলাইন PWA; ডেটা লাইভ নয় এবং রিলিজের মাধ্যমে হালনাগাদ হয়।

## ২. অবস্থান ও মাধ্যম কাঠামো প্রসারণ

- **৮ বিভাগ ও ৬৪ জেলা:** `data/locations.json` ফাইলে বাংলাদেশের ৮টি বিভাগ এবং ৬৪টি জেলার প্রমিত ID আগে থেকেই আছে।
- **শহর, উপজেলা ও টার্মিনাল/স্টপেজ:** `cityOrAreaBn` ও `routes.entries[]` ব্যবহার করে নির্দিষ্ট শহর, টার্মিনাল, স্টেশন বা ঘাট যুক্ত করা যাবে।
- **নতুন মাধ্যম:** প্রয়োজনে `data/modes.json` এবং `data/schema.json`-এ নতুন `modeId` যুক্ত করুন।

## ৩. নতুন রেকর্ড যোগ বা হালনাগাদের ধাপ

1. **মূল অফিসিয়াল উৎস ও পুনর্ব্যবহার শর্ত যাচাই করুন** এবং ফলাফল `docs/PROVENANCE_AND_REVIEW.md`-এ নথিভুক্ত করুন।
2. **`data/transport-records.json` সম্পাদনা করুন** (`data/schema.json` মেনে):
   - সংশ্লিষ্ট রেকর্ডের `lastDataUpdatedDate` এবং প্রতিটি পরিবর্তিত আইটেমের `lastDataUpdatedDate` আপডেট করুন।
   - ডেটাসেট স্তরের `lastDataUpdatedDate`, `lastDatasetReviewDate` ও `datasetVersion` আপডেট করুন (কোড না বদলালে `APP_VERSION` বদলানোর প্রয়োজন নেই)।
3. **সার্ভিস ওয়ার্কার ক্যাশ সংস্করণ বাড়ান:** `sw.js`-এর `CACHE_VERSION` বাড়ান যাতে অফলাইন ব্যবহারকারীরা নতুন বান্ডেল্ড ডেটা পান।
4. **স্বয়ংক্রিয় টেস্ট চালান:**
   ```powershell
   node --test
   ```
   সব টেস্ট পাস করলে তবেই রিলিজ প্রস্তুত করুন।

## ৪. নতুন রেকর্ডের নমুনা টেমপ্লেট

```json
{
  "id": "district-mode-short-slug",
  "titleBn": "জেলার নাম — পরিবহনের নাম",
  "titleEn": "District Name — Transport Mode Title",
  "scope": "district",
  "divisionId": "rajshahi",
  "districtIds": ["rajshahi"],
  "cityOrAreaBn": "শহর বা এলাকার নাম",
  "cityOrAreaEn": "City or Area Name",
  "modeId": "local-auto",
  "verificationStatus": "source-linked",
  "coverage": {
    "level": "limited",
    "labelBn": "সীমিত কভারেজ — কেবল অফিসিয়াল লিংক সংযুক্ত",
    "labelEn": "Limited coverage — official link only",
    "gapsBn": ["ভাড়ার সংখ্যা ও রুট এখনো আমদানি করা হয়নি।"]
  },
  "lastVerifiedDate": null,
  "lastVerificationNoteBn": "সরাসরি যাচাইয়ের বর্তমান অবস্থা লিখুন।",
  "lastDataUpdatedDate": "2026-12-26",
  "source": {
    "organizationBn": "অফিসিয়াল সংস্থার নাম",
    "organizationEn": "Official Authority Name",
    "titleBn": "অফিসিয়াল নথি বা পাতার শিরোনাম",
    "titleEn": "Official Document or Page Title",
    "originalUrl": "https://example.gov.bd/official-notice",
    "additionalSources": [],
    "publicationOrEffectiveDate": null,
    "publicationDateNoteBn": "প্রকাশ বা কার্যকরের তারিখ অজানা।",
    "reuseTermsStatus": "unverified",
    "reuseTermsCheckedDate": "2026-12-26",
    "reuseTermsNoteBn": "পুনর্ব্যবহার শর্ত নিশ্চিত না হওয়ায় সংখ্যা অনুলিপি করা হয়নি।"
  },
  "fareInfo": {
    "status": "not-imported",
    "currency": "BDT",
    "summaryBn": "ভাড়ার অবস্থার সৎ সারসংক্ষেপ।",
    "summaryEn": "Honest summary of fare status.",
    "entries": []
  },
  "routes": {
    "status": "gap",
    "summaryBn": "যাচাইকৃত রুট এখনো যুক্ত হয়নি (ডেটা গ্যাপ)।",
    "summaryEn": "Verified routes not yet included (data gap).",
    "entries": []
  },
  "guidanceItems": [
    {
      "id": "example-g1",
      "textBn": "যাত্রীদের জন্য ব্যবহারিক নির্দেশিকা।",
      "textEn": "Practical passenger guidance.",
      "verificationStatus": "source-linked",
      "sourceOrganizationBn": "অফিসিয়াল সংস্থার নাম",
      "sourceOrganizationEn": "Official Authority Name",
      "sourceTitleBn": "অফিসিয়াল নথি বা পাতার শিরোনাম",
      "sourceTitleEn": "Official Document or Page Title",
      "originalUrl": "https://example.gov.bd/official-notice",
      "publicationOrEffectiveDate": null,
      "lastVerifiedDate": null,
      "lastDataUpdatedDate": "2026-12-26",
      "sourceNoteBn": "সংক্ষিপ্ত যাচাইকরণ নোট।"
    }
  ],
  "keywords": ["জেলা", "মাধ্যম"]
}
```
