# Shorter Start button

Only `styles/topbar.css` changes.

Find this rule:

```css
#session-start {
  flex-shrink: 0;
}
```

Replace it with:

```css
#session-start {
  flex: 0 0 auto;
  box-sizing: border-box;
  width: auto;
  min-width: 0;
  height: 30px;
  padding: 0 14px;
  font-size: 13px;
  line-height: 1;
}
```
