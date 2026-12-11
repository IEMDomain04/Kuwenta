# Kuwe wallet layers

Generated with the built-in image_gen tool from the existing Kuwe artwork. See production-prompts.json for the prompt set.

All PNGs use aligned 1254 x 1254 transparent canvases. Keep the full canvas when editing or exporting; do not trim transparent margins.

Render order:
1. Rear flap (rear-flat for Friendly/Encouraging, rear-tilted for Thinking, rear-upright for other poses).
2. User photo, positioned separately by KuwePhotoWallet. It is never tinted.
3. Matching front PNG: wallet body, pocket rim, face, hands and pose details.

Friendly and Encouraging share friendly-front.png; Concerned uses sad-front.png. Privacy uses covering-eyes-front.png. Original full-pose artwork remains available for Kuwe without a photo.

The photo placement guide lives in src/features/finance/components/shared/kuwe-photo-wallet.tsx, using a 1.4 landscape photo ratio with a cream border. Keep the lower edge behind the opaque front pocket and the upper edge above it.

App icon: assets/images/kuwe-app-icon.png.
Android adaptive foreground: assets/images/kuwe-adaptive-foreground.png over #EAF1DF.
The original blue app icon and original poses have been preserved. Launcher/splash icon updates require a new APK.

These are transparent raster layers, not editable vector source files.
