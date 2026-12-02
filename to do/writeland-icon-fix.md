# Fix: page icons render huge and black

Only `src/icons.js` changes.

In the `PAGE_ICONS` list, every icon except the first (the plain page) has an `svg:` string that starts with `<svg viewBox="0 0 16 16">`. Change each of those to start with `<svg class="tree-icon" viewBox="0 0 16 16">`.

That is book, list, pencil, map, star, idea, flag, crown and magic. For example, the star becomes:

```js
  {
    key: "star",
    label: "Star",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M8 2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.2l-3.6 1.9.7-4L2.2 6.3l4-.6z" /></svg>',
  },
```

Do the same for the other eight. Change nothing else. The `class="tree-icon"` part is what gives them the same size and outline style as the folder and page icons.
