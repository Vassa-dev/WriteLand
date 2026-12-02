# Fix: changing a page's icon doesn't update until something else refreshes

Only `src/sidebar/actions.js` changes.

In `changePageSize`, the `onSubmit` function ends with `setPageSettingsIfOpen(...)`. Add two lines after it, so it reads:

```js
    onSubmit: async ({ page, counts, icon }) => {
      await window.api.writeFile(
        entry.path,
        serializeDocument(doc.html, { ...doc, page, counts, icon }),
      );
      setPageSettingsIfOpen(entry.path, { page, counts, icon });

      // re-read the folder so the sidebar and the boxes show the new icon
      await refreshDir(entry.path.replace(/[\\/][^\\/]*$/, ""));
      notifyTreeChange();
    },
```

`refreshDir` and `notifyTreeChange` are already imported at the top of the file (they are used by rename). Keep the rest of `changePageSize` as it is. If the existing `onSubmit` already has slightly different argument names, keep those names and only add the last two lines at the end.
