# Release checklist

1. Review all new files, dataset terms and attribution links. Refresh the provenance log when records change. Check that the intended branch includes the maps, fonts, tests and notices.
2. Keep the version in package.json, its lockfile, the app constant, HTML labels, service worker and documentation in sync. Record changes in the changelog. Keep dataset dates tied to actual reviews.
3. From a clean checkout run the [full checks](../README.md). Try a new install and an upgrade from a previous cache. Manually check location denial, Bangla text, keyboard navigation and an offline restart on a phone.
4. On GitHub select **Settings → Pages → Build and deployment → GitHub Actions**. Enable private vulnerability reporting and restrict the github-pages environment to main. Review the site's visibility before merging.
5. Merge through a reviewed pull request. The [workflow](../.github/workflows/release.yml) checks pushes and pull requests. Only a verified main push or a manual run on main deploys dist/. The workflow does not create tags or releases.
6. Open the deployment URL from the Actions job. Test the sample route and offline refresh. Date the changelog and tag the reviewed release commit only after verification. Include the data limitations and notices in the release notes.
7. For rollback, revert the faulty change through review and redeploy a known good bundle. Confirm the service worker updates on a returning device.
