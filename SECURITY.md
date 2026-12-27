# Security Policy · নিরাপত্তা নীতিমালা

## Supported Versions

Security fixes target the latest public beta release branch.

| Version | Supported |
| --- | --- |
| `0.6.x` | Yes |
| `< 0.6.0` | No |

## Reporting a Vulnerability

Please **do not** disclose security vulnerabilities in public issues or pull requests.

1. Use GitHub's [private vulnerability reporting](https://github.com/Deprogit/JonoJatra/security/advisories/new) whenever enabled.
2. If private reporting is unavailable, open a minimal issue requesting a private contact channel without sharing exploit or technical details.

### What to Include

- Affected version (for example `v0.6.5`), browser, and device/OS
- Potential security impact (for example XSS, service worker cache poisoning, open redirect, or privacy leak)
- Minimal reproduction steps using **fictional** routes or test inputs
- **Do not include** real GPS traces, credentials, tickets, or personal data

### Response & Disclosure Process

- Maintainers aim to acknowledge receipt within **72 hours**.
- Confirmed vulnerabilities are reproduced privately, fixed with a regression test, and released before coordinated public disclosure.
- Reporters are credited in the release advisory unless they prefer to remain anonymous.

## Scope Notes

JonoJatra is a static, client-side Progressive Web App with no backend or user accounts. External links (operator ticketing portals, Google Maps, OpenStreetMap, OSRM) are operated by third parties under their own security and privacy policies. See [PRIVACY.md](PRIVACY.md) for local storage and network behavior.

---

## বাংলা সারসংক্ষেপ

নিরাপত্তা ত্রুটি প্রকাশ্য ইস্যুতে না জানিয়ে গিটহাবের [ব্যক্তিগত রিপোর্ট](https://github.com/Deprogit/JonoJatra/security/advisories/new) ব্যবহার করুন। সুবিধাটি না থাকলে বিস্তারিত প্রকাশ না করে ব্যক্তিগত যোগাযোগের মাধ্যম চান। রিপোর্টে অ্যাপের সংস্করণ, ব্রাউজার, সম্ভাব্য ঝুঁকি ও কাল্পনিক যাত্রা ব্যবহার করে পুনরুৎপাদনের ধাপ দিন—আসল অবস্থান, পাসওয়ার্ড বা ব্যক্তিগত তথ্য দেবেন না।
