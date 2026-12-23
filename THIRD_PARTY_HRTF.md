# HUTUBS data attribution

Source: Brinkmann, Fabian; Dinakaran, Manoj; Pelzer, Robert; Wohlgemuth, Jan Joschka; Seipel, Fabian; Voss, Daniel; Grosche, Peter; Weinzierl, Stefan (2019), *The HUTUBS head-related transfer function (HRTF) database*, Technische Universität Berlin, https://doi.org/10.14279/depositonce-8487

Source files: https://sofacoustics.org/data/database/hutubs/ (pp2, pp15 and pp44 measured HRIRs). The SOFA headers specify CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Only anonymized directional impulse responses and measurement coordinates are included here. No head meshes, anthropometric data or contact metadata are redistributed.

Changes: scaled each model by a fixed gain so the same test sound has comparable levels without exaggerated peaks; quantized to signed little-endian 16-bit at the original 44.1 kHz. Coordinates and order retained. Browser uses a nearest measured direction, sinc resampling to context sample rate, stereo convolution without per-direction automatic gain normalization, original inverse-distance gain and user volume. Head yaw crossfades adjacent measured directions. No claim of personal HRTF measurement or better localization for every person. Source and converted SHA-256 values are recorded in hrtf-data.mjs.
