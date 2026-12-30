# PayOrbit UI dependencies

The signed-in app and offline demo use the same calendar and expense engine. UI components receive local data. The redesign does not introduce a remote UI provider, an icon lookup service or a new API credential.

| Component | Installed version | License | Use |
| --- | --- | --- | --- |
| [Radix Dialog](https://github.com/radix-ui/primitives/blob/main/LICENSE) | 1.3.8 | MIT | Modal focus, dismissal and accessible titles |
| [Motion](https://github.com/motiondivision/motion) | 15.0.3 | MIT | Short section transitions with device motion preferences |
| [NumberFlow React](https://github.com/barvian/number-flow) | 0.6.2 | MIT | Locale-aware totals, unmounted in privacy mode |
| [Recharts](https://github.com/recharts/recharts/blob/main/LICENSE) | 3.11.3 | MIT | Monthly recurring forecast, loaded on demand in production |
| [Lucide React](https://github.com/lucide-icons/lucide/blob/main/LICENSE) | 1.96.0 | ISC and MIT | Navigation, forms and general icons |

The production build generates third-party-licenses.md. Preserve notices when distributing the app. Bank and retail artwork is documented separately in ICONS.md.

## Other options reviewed

The free code in [shadcn/ui](https://github.com/shadcn-ui/ui), [Magic UI](https://github.com/magicuidesign/magicui) and [affectUI](https://www.affectui.com/guides/ai-chat-ui-components-react) overlaps existing controls. Paid components and templates are outside this review. The existing calendar handles recurrence, cycle moves and date selection. Adding [dnd kit](https://github.com/clauderic/dnd-kit) or [DayPicker](https://github.com/gpbl/react-day-picker) would require separate interaction testing. [Liquid Glass React](https://github.com/rdev/liquid-glass-react) and [Bézier Easing](https://github.com/gre/bezier-easing) are unnecessary for the solid surfaces and short transitions used here. These alternatives were not installed or audited as dependencies.

## Rechecking a release

Run npm ci --ignore-scripts, npm audit, npm test, npm run build and npm run demo. Set CHROME to a local Chromium executable and run npm run smoke and node smoke-ai.mjs. Check the live signed-in build independently before release. An audit covers known advisories at the time it runs and cannot rule out malicious or undisclosed behavior.
