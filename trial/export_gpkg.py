"""Convert the effective atlas into geometry layers in a local engineering CRS."""
import json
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
crs.SetLocalCS('Magic Forest 3D 02')
crs.SetLinearUnits('atlas unit',model['metres_per_unit'])
target=str(out/'forest.gpkg')
driver=ogr.GetDriverByName('GPKG')
if Path(target).exists():
    driver.DeleteDataSource(target)
ds=driver.CreateDataSource(target)
def feature_geometry(f):
    geom=ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
    assert geom.IsValid() and geom.IsSimple()
    return geom
for name,items in groups.items():
    layer=ds.CreateLayer(name,crs,feature_geometry(items[0]).GetGeometryType())
    fields={}
    for item in items:
        for k,v in item['properties'].items():
            fields[k]=ogr.OFTReal if isinstance(v,(int,float)) else ogr.OFTString
    for k,kind in fields.items():
        layer.CreateField(ogr.FieldDefn(k,kind))
    layer.StartTransaction()
    for item in items:
        f=ogr.Feature(layer.GetLayerDefn())
        f.SetGeometry(feature_geometry(item))
        for k,v in item['properties'].items():
            f.SetField(k,json.dumps(v) if isinstance(v,list) else v)
        layer.CreateFeature(f)
    layer.CommitTransaction()
ds=None
ds=ogr.Open(target)
assert ds.GetLayerCount()==len(groups)
for name,items in groups.items():
    layer=ds.GetLayerByName(name)
    assert layer.GetFeatureCount()==len(items)
    for record,original in zip(layer,items):
        assert record.GetGeometryRef().ExportToIsoWkb()==feature_geometry(original).ExportToIsoWkb()
print('GeoPackage verified',len(groups),'layers,',len(model['features']),'features')
