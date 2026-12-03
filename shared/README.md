# Greater Mumbai boundary data

`greaterMumbaiBoundaryData.js` contains the 24 BMC administrative ward polygons distributed in the `BMC_admin_wards.geojson` dataset by [sanjanakrishnan/mumbai_spatial_data](https://github.com/sanjanakrishnan/mumbai_spatial_data). The dataset describes these as MCGM administrative boundaries. It is used as a municipality reference for map bounds and service-area point validation; it is not an official BMC-published GIS export, and should be checked against a current BMC GIS boundary before using it as a legal/operational boundary.

The BMC's own GIS policy documents a centralized GIS facility, and BMC procurement documents identify the municipal ward boundary layer as sourced from MCGM. Those documents support the municipal reference, but do not publish this exact downloadable geometry.
