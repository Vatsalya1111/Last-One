# Future Roadmap

## Next (quality and confidence)
1. **More tests.** Component tests for the React modals (timer countdown in `DecisionModal`), the offline auth fallback and `saveService` conflict resolution. Run both suites in CI on every push.
2. **Verify untested paths.** The live LLM ORION with a real key, the TRUST ending, touch play on phones, a deployed Vercel + Render instance.
3. **Balance pass.** Play every mission by hand at normal speed and tune hazard rates, damage and energy so a careful player survives comfortably and a reckless one doesn't.
4. **Bundle size.** Lazy-load dashboard panels and the ending, and split lucide icons. Target a main chunk under 400 kB.

## Soon (content)
- **New disasters** through the Disaster Engine: wildfire (smoke danger zones, wind-driven front), cyclone (shelter timing, debris), heatwave (energy/water management), tsunami (earthquake → evacuate inland).
- A second-act **survivor NPC** encounter (dialogue only, no combat) whose trust also matters.
- More **ORION topics** per scenario, and Hindi voice tuning.
- Mission **replay** from the dashboard to improve best scores (completions are already stored).

## Later (platform)
- PostgreSQL (see DEPLOYMENT_GUIDE.md §3) and a persistent server rate limiter (Redis).
- Email verification and password reset for registered accounts.
- Leaderboards from `disaster_completions`.
- PWA install and offline caching of the bundle.
- Teacher/classroom mode: a summary of the preparedness lessons a student encountered and which they got right (data is already in `decisions`).
- More languages (the `Dict` type makes missing keys a compile error).
