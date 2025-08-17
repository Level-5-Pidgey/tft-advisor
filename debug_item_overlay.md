# Debug Guide: Finding the "0" Overlay Issue

## Problem

Items/components have a "0" character overlayed on them, appearing as text content between the img tag and the indicator div.

## HTML Structure from Issue

```html
<img alt="Needlessly Large Rod" ...>0<div class="absolute -bottom-1 -left-1 w-2 h-2...
```

## Diagnostic Steps

1. **Check Browser DevTools**:
    - Right-click on an item showing "0"
    - Select "Inspect Element"
    - Look for the text node containing "0"
    - Trace up the DOM tree to find which React component is rendering it

2. **Search for JSX Expressions**:

    ```bash
    # Find any JSX expressions that might render 0
    grep -r "\{.*items\[.*\].*\}" src/
    grep -r "\{.*count.*\}" src/
    grep -r "\{.*\|\|.*0.*\}" src/
    ```

3. **Look for Item Selection Components**:
    - The issue appears to be in a component that shows ALL items for selection
    - Not in the OwnedItemsSection (which only shows owned items)
    - Check for components that map over all game items

## Common Causes

1. **Accidental JSX Expression**: `{count}` or `{items[itemId]}` rendering 0
2. **Conditional Rendering**: `{count && <Component />}` where count is 0
3. **Missing Guard**: `{items[itemId] || 0}` accidentally being rendered

## Likely Locations

- Item selector/grid component (not found in search)
- Component that displays all available items with counts
- Wrapper around ItemIcon that includes count display

## Fix Strategy

Once you find the component:

1. Wrap count expressions in proper conditionals
2. Use `{count > 0 && count}` instead of `{count}`
3. Or use `{count > 0 ? count : null}` to prevent 0 rendering
