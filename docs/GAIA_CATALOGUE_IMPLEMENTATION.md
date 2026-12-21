# SKYTRACE Gaia DR3 catalogue profile

## Data retrieval

The authenticated exact-source endpoint queries `gaiadr3.gaia_source` and left-joins `gaiadr3.astrophysical_parameters` on the exact Gaia `source_id`. It requests CSV rather than JSON so the 64-bit Gaia identifier remains an exact string and is never rounded by JavaScript number parsing.

The source profile includes astrometry, photometry, selected astrometric/photometric quality indicators, GSP-Phot atmospheric and distance estimates, and selected FLAME/GSP-Spec parameters. Missing archive values remain `null` and are displayed as unavailable.

## Survey imagery

The profile requests a coordinate-centred cutout from CDS HiPS2FITS. DSS2 colour is the default; DSS2 red and Pan-STARRS DR1 colour are selectable. Pan-STARRS availability depends on sky coverage. The image is a survey field cutout centred on the catalogue coordinates, not a resolved image of the individual star.

## Scientific interpretation

- Gaia catalogue astrometry and photometry are catalogue measurements.
- GSP-Phot and FLAME outputs are pipeline-inferred astrophysical parameters, not direct measurements.
- The displayed GSP-Phot lower/upper values are the archive's 16th/84th percentile bounds where present.
- The inverse-parallax distance shown in the overview is explicitly approximate. The Gaia GSP-Phot distance is shown separately.
- Missing values are never replaced with invented estimates.

## Providers

- ESA Gaia Archive TAP: https://gea.esac.esa.int/archive/
- Gaia DR3 data model: https://gea.esac.esa.int/archive/documentation/GDR3/Gaia_archive/chap_datamodel/
- CDS HiPS2FITS: https://alasky.cds.unistra.fr/hips-image-services/hips2fits

The legacy SIMBAD-backed `/api/catalogue/search` endpoint has been removed; the active catalogue path is Gaia DR3.
