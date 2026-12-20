"""Convert the effective atlas into geometry layers in a local engineering CRS."""
import json
import math
import os
import tempfile
from pathlib import Path
from osgeo import gdal,ogr,osr

gdal.UseExceptions()
ogr.UseExceptions()
out=Path('dist/data')
model=json.loads((out/'local.json').read_text())
groups={}
for feature in model['features']:
    groups.setdefault(feature['properties']['layer'],[]).append(feature)
crs=osr.SpatialReference()
crs.SetLocalCS('Magic Forest '+model['version'].replace('-',' '))
crs.SetLinearUnits('atlas unit',model['metres_per_unit'])
# Stage the new survey beside the output. Keep the last verified
# GeoPackage intact if a source geometry or profile fails validation.
staging=tempfile.TemporaryDirectory(dir=out)
target=str(Path(staging.name)/'forest.gpkg')
driver=ogr.GetDriverByName('GPKG')
ds=driver.CreateDataSource(target)

def encode(value):
    if isinstance(value,(dict,list)):
        return json.dumps(value,ensure_ascii=False,allow_nan=False,separators=(',',':'))
    return value

# Also retain the vertical datum and procedural totals when the GeoPackage
# is opened without local.json. The metadata does not add another GIS layer.
metadata={k.upper():str(encode(v)) for k,v in model.items() if k not in ('type','features')}
ds.SetMetadata(metadata)

def feature_geometry(f):
    geom=ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
    assert geom.IsValid() and geom.IsSimple(), (f['properties']['layer'],f['properties']['link'],f['properties'].get('tunnel_no'))
    return geom

for name,items in groups.items():
    layer=ds.CreateLayer(name,crs,feature_geometry(items[0]).GetGeometryType())
    fields={}
    for item in items:
        for k,v in item['properties'].items():
            fields.setdefault(k,set()).add(type(v))
    for k,types in fields.items():
        kind=ogr.OFTInteger64 if types=={int} else ogr.OFTReal if types<={float,int} else ogr.OFTString
        layer.CreateField(ogr.FieldDefn(k,kind))
    layer.StartTransaction()
    for item in items:
        f=ogr.Feature(layer.GetLayerDefn())
        f.SetGeometry(feature_geometry(item))
        for k,v in item['properties'].items():
            f.SetField(k,encode(v))
        layer.CreateFeature(f)
    layer.CommitTransaction()
ds=None
ds=ogr.Open(target)
assert ds.GetLayerCount()==len(groups)
for key,value in metadata.items():
    assert ds.GetMetadataItem(key)==value,key
for name,items in groups.items():
    layer=ds.GetLayerByName(name)
    assert layer.GetFeatureCount()==len(items)
    if name in ('home_room','bird_nest','water_view','mole_room','mole_tunnel','door','village_work','villager','mole_exit','molehill','hermitage','rabbit_floor','cave_hall','cave_tunnel','interior_route','approach','stream_axis'):
        assert ogr.GT_HasZ(layer.GetGeomType()),name
    assert math.isclose(layer.GetSpatialRef().GetLinearUnits(),model['metres_per_unit'])
    for record,original in zip(layer,items):
        assert record.GetGeometryRef().ExportToIsoWkb()==feature_geometry(original).ExportToIsoWkb()
        for k,v in original['properties'].items():
            assert record.GetField(k)==encode(v),(name,k,record.GetField(k),v)
assert ds.GetLayerByName('frame').GetExtent()==tuple(model['bounds'][i] for i in (0,2,1,3))
layer=record=ds=None
os.replace(target,out/'forest.gpkg')
staging.cleanup()
print('GeoPackage verified',len(groups),'layers,',len(model['features']),'features')
