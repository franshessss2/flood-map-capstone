# Puerto Princesa boundary data

This project uses the Puerto Princesa City subset of *Philippines – Subnational Administrative Boundaries*, Common Operational Dataset (COD-AB), version 03. The National Mapping and Resource Information Authority (NAMRIA) and Philippine Statistics Authority (PSA) produced the source data. OCHA Philippines contributed the dataset, and OCHA Field Information Services and the Humanitarian Data Exchange (HDX) publish it. [HDX dataset](https://data.humdata.org/dataset/cod-ab-phl), [HDX license and resource metadata](https://data.humdata.org/api/3/action/package_show?id=cod-ab-phl), [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/).

The downloaded archive contains source features marked valid on 13 February 2025. It was retrieved on 7 December 2026. Both member checksums, as recorded in the upstream ZIP, matched the extracted data. [Source GeoJSON archive](https://data.humdata.org/dataset/caf116df-f984-4deb-85ca-41b349d3f313/resource/0120c30e-ba8b-487d-83f5-a664eddd3a8e/download/phl_admin_boundaries.geojson.zip).

| Project file | Source member | Upstream ZIP CRC-32 | Selection and changes |
| --- | --- | --- | --- |
| `puerto-princesa-barangays.geojson` | `phl_admin4.geojson` | `64987de1` | Filtered to the 66 features whose `adm3_pcode` is `PH1705316`. Recorded the source code, kept the Polygon or MultiPolygon and all 173,696 coordinate positions, rounded coordinates to seven decimals, and matched display names and ten-digit barangay codes to the PSA roster by the three-digit barangay index. |
| `../supabase/city-boundary.sql` | `phl_admin3.geojson` and `phl_admin4.geojson` | `d0a01564` / `64987de1` | Selected the single city feature `PH1705316` and the 66 matching barangay features. Embedded the city MultiPolygon and each barangay Polygon or MultiPolygon at source coordinate precision. The database canonicalizes the barangay name and requires its polygon to cover every new report coordinate. |

The current code for this city in the PSA roster is `1731500000` with correspondence code `175316000`. The roster lists 66 barangays. It supplies names for manual selection if geometry cannot load or a pin matches more than one feature. The roster website identifies CC BY 4.0 as its license unless otherwise stated. [PSA city roster](https://psa.gov.ph/classification/psgc/barangays/1731500000), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The source extent is approximately 9.489539°–10.310151° north and 118.408762°–119.158582° east. Browser coordinates use WGS 84 with longitude first in GeoJSON. The app uses the extracted barangay geometry as a selection aid and gives the resident the final choice. The database stores the same admin4 polygons privately, canonicalizes the final name, and requires the selected barangay to cover the coordinate. The separate city geometry continues to enforce overall placement. [GeoJSON specification](https://www.rfc-editor.org/rfc/rfc7946.html).

## Applying the database boundary

Apply `schema.sql` first. Then apply `supabase/city-boundary.sql` to the same database using `psql` and the project's database connection environment variables. The SQL installs PostGIS if needed, stores the city geometry in the private schema, and checks new reports and changes to report coordinates. Existing reports and edits to their other fields are preserved.

```sh
psql -X -v ON_ERROR_STOP=1 -f schema.sql -f supabase/city-boundary.sql
```

The script is transactional and repeatable. PostGIS ignores ring direction for the containment test and accepts points on the city polygon's edge. [Supabase PostGIS setup](https://supabase.com/docs/guides/database/extensions/postgis), [PostGIS ST_Covers](https://postgis.net/docs/ST_Covers.html), [psql file and error handling](https://www.postgresql.org/docs/18/app-psql.html).

## Limitations

The dataset supports indicative humanitarian mapping. Coastlines, city limits, and barangay borders can differ from survey-grade or newly adjudicated boundaries. The app uses a broad source-derived rectangle before the database polygon check. Pins in gaps or ambiguous barangay overlaps require manual selection, and the city polygon can reject coastal points outside the mapped land boundary. A server-side barangay mismatch is rejected even if a caller bypasses the browser. If the local government supplies revised boundaries with redistribution terms, update the browser file, the SQL, and the issued attribution together.
