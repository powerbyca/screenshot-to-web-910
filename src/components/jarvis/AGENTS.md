# Jarvis UI rules

- **Cockpit profiles.** `ui.profile` (`predator|s23|byd|tv`) picks the layout in `cockpit/Cockpit.tsx`; BYD orientation is `ui.bydOrientation` (`auto` follows the real viewport). Layout sizes come from the profile and container queries, not from invented device data. Why: same 5 blocks on every screen.
- **Sober controls.** Voice and stop are only `VoiceButton`/`PauseButton` (`cockpit/Controls.tsx`, `ctl-*` utilities, 36 px, 40 px on BYD/TV); no solid amber/carmine fill, never full width. Why: owner banned loud giant buttons.
- **Dock standby.** Spaces outside `CORE_GROUP_IDS` stay in the collapsed Standby list until the bridge sends them real signal. Why: menu shows only what is alive.
- **Sticky shell.** The Meta-OS root uses `overflow-x-clip`, never `overflow-x-hidden`. Why: hidden turns it into a scroll container and unsticks the header.
- **Snapshot blocks.** The 5 real blocks render only from `cockpit/Blocks.tsx` and show `Aguardando snapshot` when the block is absent. Why: one honest empty state.
