# India's outline and state boundaries for the centres map, from the Survey of India state layer.
# Source: yashveeeeeeer/india-geodata, release admin/states, SOI_States.parquet (CC BY 4.0; Survey of India terms apply).
#   gh release download admin/states -R yashveeeeeeer/india-geodata -p SOI_States.parquet -D <dir>
#   python scripts/make_india_boundary.py <dir>/SOI_States.parquet   -> site/india.geojson
# Simplified to about 2 km so the file stays small; shared state borders stay shared (no gaps or slivers).
import sys, json, geopandas as gpd, shapely
TOL = 0.02  # degrees, about 2 km: plenty at the zoom levels this map uses
d = gpd.read_parquet(sys.argv[1]).to_crs(4326)
d['geometry'] = shapely.make_valid(d.geometry.values, method='structure', keep_collapsed=False)
simple = shapely.coverage_simplify(d.geometry.values, TOL)
states = gpd.GeoSeries(simple, crs=4326)
outline = shapely.union_all(simple).boundary
inner = shapely.difference(shapely.union_all([g.boundary for g in simple]), outline.buffer(1e-6))
r = lambda g: json.loads(shapely.to_geojson(shapely.set_precision(g, 0.001)))
fc = {'type': 'FeatureCollection', 'source': 'Survey of India state boundaries via github.com/yashveeeeeeer/india-geodata (CC BY 4.0)',
      'features': [{'type': 'Feature', 'properties': {'kind': 'country'}, 'geometry': r(outline)},
                   {'type': 'Feature', 'properties': {'kind': 'state'}, 'geometry': r(inner)}]}
s = json.dumps(fc, separators=(',', ':'))
open('site/india.geojson', 'w').write(s)
print('states', len(d), 'bytes', len(s))
