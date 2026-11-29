from InfoGen_Data import InfoGenHelpFormatter
from InfoGen_Data import ADBCClient, CurrentSQLVariation, ReadSQLToDataFrame
from InfoGen_Data import CheckNamespace
from InfoGen_Data import QueryAnnotations

lazy import yaml, json

from typing import Literal
lazy from sqlalchemy import Table, MetaData, Column, select, and_, or_, not_, case
lazy from sqlalchemy import String, Double, Integer, Boolean, DateTime, BigInteger, Text
lazy from sqlalchemy.orm import aliased
lazy from pandas import notna
lazy from pandas.api.types import is_dict_like
lazy from tabulate import tabulate
lazy from numpy import nan
from itertools import chain

_NamespaceBuffer = ""

def GetNamespace():
    return _NamespaceBuffer

def SetNamespace(NewNamespace):
    global _NamespaceBuffer
    CheckNamespace(NewNamespace)
    _NamespaceBuffer = NewNamespace

def _PreCheck(Namespace, SystemName):
    if Namespace != "-A":
        if Namespace == None:
            raise ValueError("必须指定一个命名空间")
        CheckNamespace(Namespace)

def _Dict_Insert(Source:dict, Pos, Key, Value):
    Items = list(Source.items())
    Idx = Items.index((Pos, Source[Pos])) + 1
    return dict(chain(Items[:Idx], [(Key, Value)], Items[Idx:]))

def _QuerySystem_Unchecked(Namespace, SystemName):
    Cols = [Column(i, j) for i, j in [
        ["system_id",              String(256)],
        ["main_id",                String(255)],
        ["source_file",            String(1024)],
        ["source_hash",            String(512)],
        ["code_page",              Integer],
        ["esi_estimator",          String(32)],
        ["absolute_orbit",         Boolean],
        ["common_plane_threshold", Integer],
        ["namespace",              String(255)],
        ["n_stars",                Integer],
        ["n_planets",              Integer],
        ["n_dwarf_planets",        Integer],
        ["n_satellites",           Integer],
        ["n_minor_planets",        Integer],
        ["n_comets",               Integer],
        ["spectral_types",         Text],
        ["create_date",            DateTime],
        ["modified_date",          DateTime]
    ]]
    Tbl = Table("ig_system", MetaData(), *Cols)

    Statement = ""
    if Namespace == "-A":
        Statement = str(select(Tbl)
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    elif SystemName == None or SystemName == "":
        Statement = str((select(Tbl)
            .where(Tbl.c.namespace == Namespace))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    else:
        Statement = str((select(Tbl)
            .where(Tbl.c.namespace == Namespace)
            .where(or_(Tbl.c.main_id == SystemName, Tbl.c.system_id == SystemName)))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    Connection = ADBCClient()
    Result = ReadSQLToDataFrame(Statement, Connection)
    Connection.close()

    Result["create_date"] = Result["create_date"].dt.to_pydatetime().apply(lambda x: x.isoformat())
    Result["modified_date"] = Result["modified_date"].dt.to_pydatetime().apply(lambda x: x.isoformat())

    Tags = QueryAnnotations(Namespace, "system", Result["system_id"])
    Result = Result.to_dict(orient = 'records')
    Result = [_Dict_Insert(i, "main_id", "annotations", Tags[i["system_id"]]) 
        if i["system_id"] in Tags.keys() else i for i in Result]

    return Result

def _QuerySystem(Namespace, SystemName, OutFmt):
    _PreCheck(Namespace, SystemName)

    SystemDict = _QuerySystem_Unchecked(Namespace, SystemName)

    if len(SystemDict) == 0:
        return "没找到任何资源"

    match OutFmt:
        case "json":
            return json.dumps(SystemDict,
                ensure_ascii = False,
                indent = 4
            )
        case "yaml":
            return yaml.dump(SystemDict,
                allow_unicode = True, 
                sort_keys = False, 
                default_flow_style = False, 
                indent = 2,
            )
        case "wide":
            return str(tabulate([{
                    "namespace": i["namespace"], 
                    "main_id": i["main_id"], 
                    "spectral_types": i["spectral_types"], 
                    "create_date": i["create_date"], 
                    "system_id": i["system_id"], 
                    "source_file": i["source_file"]} 
                    for i in SystemDict
                ], 
                headers = "keys", 
                tablefmt = "plain", 
                showindex = False
            ))
        case _:
            return str(tabulate([{
                    "namespace": i["namespace"], 
                    "main_id": i["main_id"], 
                    "spectral_types": i["spectral_types"], 
                    "create_date": i["create_date"]} 
                    for i in SystemDict
                ], 
                headers = "keys", 
                tablefmt = "plain", 
                showindex = False
            ))

def _QueryAllObjectsInSystem_Unchecked(Namespace, SystemName, ObjectType):
    SysCols = [Column(i, j) for i, j in [
        ["system_id",              String(256)],
        ["main_id",                String(255)],
        ["namespace",              String(255)]
    ]]
    SysTbl = Table("ig_system", MetaData(), *SysCols)

    Cols = [Column(i, j) for i, j in [
        ["object_id",        String(256)],
        ["system_id",        String(256)],
        ["parent_object_id", String(256)],
        ["primary_name",     String(255)],
        ["otype",            String(32)],
        ["class",            String(64)],
        ["depth",            Integer]
    ]]
    Tbl = Table("ig_object", MetaData(), *Cols)
    PTbl = aliased(Tbl, name = "primaries")
    CTbl = aliased(Tbl, name = "companions")

    Query = (select(SysTbl.c.main_id.label("system"), CTbl.c.object_id, CTbl.c.otype, 
        CTbl.c.primary_name.label("ident"), PTbl.c.primary_name.label("parent_body"),
        CTbl.c["class"], CTbl.c.depth)
        .select_from(CTbl
            .join(SysTbl, SysTbl.c.system_id == CTbl.c.system_id)
            .outerjoin(PTbl, CTbl.c.parent_object_id == PTbl.c.object_id))
        .where(SysTbl.c.namespace == Namespace)
        .where(or_(SysTbl.c.main_id == SystemName, SysTbl.c.system_id == SystemName)))
    if ObjectType != None and ObjectType != "":
        Query = Query.where(CTbl.c.otype == ObjectType)
    Query = str(Query.compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    Connection = ADBCClient()
    Result = ReadSQLToDataFrame(Query, Connection)
    Connection.close()
    return Result

def _QueryObject_Unchecked(Namespace, ObjectName, Info = []):
    SysCols = [Column(i, j) for i, j in [
        ["system_id",              String(256)],
        ["main_id",                String(255)],
        ["namespace",              String(255)]
    ]]
    SysTbl = Table("ig_system", MetaData(), *SysCols)

    Cols = [Column(i, j) for i, j in [
        ["object_id",        String(256)],
        ["system_id",        String(256)],
        ["parent_object_id", String(256)],
        ["primary_name",     String(255)],
        ["otype",            String(32)],
        ["class",            String(64)],
        ["depth",            Integer],
        ["sibling_index",    Integer],
        ["is_minor",         Boolean]
    ]]
    Tbl = Table("ig_object", MetaData(), *Cols)
    PTbl = aliased(Tbl, "parents")
    BasicLabels = [
        "namespace", "system",
        "object_id", "system_id", "parent_object_id", "parent_object",
        "ident", "otype", "class",
        "depth", "sibling_index", "is_minor"
    ]
    SelectList = [
        Tbl.c.object_id, Tbl.c.system_id, Tbl.c.parent_object_id, PTbl.c.primary_name.label("parent_object"),
        Tbl.c.primary_name.label("ident"),
        Tbl.c.otype, Tbl.c["class"], Tbl.c.depth,
        Tbl.c.sibling_index, Tbl.c.is_minor,
        SysTbl.c.main_id.label("system"), SysTbl.c.namespace
    ]
    JoinQuery = Tbl.join(SysTbl, SysTbl.c.system_id == Tbl.c.system_id)
    JoinQuery = JoinQuery.outerjoin(PTbl, Tbl.c.parent_object_id == PTbl.c.object_id)

    IdentCols = [Column(i, j) for i, j in [
        ["object_id", String(256)],
        ["alias",     String(255)]
    ]]
    IdentTbl = Table("ig_identifiers", MetaData(), *IdentCols)
    JoinQuery = JoinQuery.join(IdentTbl, IdentTbl.c.object_id == Tbl.c.object_id)

    OrbitList, OrbitLabels = [], []
    if "orbit" in Info:
        OrbCols = [Column(i, j) for i, j in [
            ["object_id",              String(256)],
            ["ref_plane",              String(32)],
            ["position_x",             Double],
            ["position_y",             Double],
            ["position_z",             Double],
            ["period",                 Double],
            ["pericenter_dist",        Double],
            ["aphelion_dist",          Double],
            ["semi_major_axis",        Double],
            ["eccentricity",           Double],
            ["inclination",            Double],
            ["inclination_ecliptic",   Double],
            ["ascending_node",         Double],
            ["asc_node_ecliptic",      Double],
            ["epoch",                  Double],
            ["arg_of_pericenter",      Double],
            ["arg_of_peri_ecliptic",   Double],
            ["mean_anomaly",           Double],
            ["synodic_month",          Double],
            ["binary_orbit",           Boolean],
            ["is_primary",             Boolean],
            ["primary_name",           String(255)],
            ["companion_name",         String(255)],
            ["b_period",               Double],
            ["b_pericenter_dist",      Double],
            ["b_aphelion_dist",        Double],
            ["b_semi_major_axis",      Double],
            ["b_eccentricity",         Double],
            ["b_inclination",          Double],
            ["b_inclination_ecliptic", Double],
            ["b_ascending_node",       Double],
            ["b_asc_node_ecliptic",    Double],
            ["b_epoch",                Double],
            ["b_arg_of_pericenter",    Double],
            ["b_arg_of_peri_ecliptic", Double],
            ["b_mean_anomaly",         Double]
        ]]
        OrbTbl = Table("ig_orbit", MetaData(), *OrbCols)
        BinaryCondSt = (and_(Tbl.c.otype.in_(["Star", "Barycenter"]), not_(or_(and_(OrbTbl.c.binary_orbit.is_(True), OrbTbl.c.is_primary.is_(False)), and_(OrbTbl.c.binary_orbit.is_(False), OrbTbl.c.ref_plane.not_in(["Static", "Fixed"]))))))
        BinaryCondPl = (and_(Tbl.c.otype.not_in(["Star", "Barycenter"]), OrbTbl.c.binary_orbit.is_(True)))
        PrimCompCond = (and_(OrbTbl.c.binary_orbit, OrbTbl.c.is_primary.is_(False)))
        OrbitLabels = ["ref_plane", "primary_name", "companion_name", 
            "period", "synodic_month", "pericenter_dist", "aphelion_dist", "semi_major_axis",
            "eccentricity", "inclination", "ascending_node", "arg_of_pericenter", "mean_anomaly",
            "incl_ecliptic", "asc_node_ecliptic", "arg_of_peri_ecliptic"]
        OrbitList = [
            case((BinaryCondSt, None), else_ = OrbTbl.c.ref_plane).label("ref_plane"),
            case((PrimCompCond, OrbTbl.c.primary_name), else_ = None).label("primary_name"),
            case((PrimCompCond, OrbTbl.c.companion_name), else_ = None).label("companion_name"),
            case((BinaryCondPl, OrbTbl.c.b_period), (BinaryCondSt, None), else_ = OrbTbl.c.period).label("period"),
            case((Tbl.c.otype != "Moon", None), else_ = OrbTbl.c.synodic_month).label("synodic_month"),
            case((BinaryCondPl, OrbTbl.c.b_pericenter_dist), (BinaryCondSt, None), else_ = OrbTbl.c.pericenter_dist).label("pericenter_dist"),
            case((BinaryCondPl, OrbTbl.c.b_aphelion_dist), (BinaryCondSt, None), else_ = OrbTbl.c.aphelion_dist).label("aphelion_dist"),
            case((BinaryCondPl, OrbTbl.c.b_semi_major_axis), (BinaryCondSt, None), else_ = OrbTbl.c.semi_major_axis).label("semi_major_axis"),
            case((BinaryCondPl, OrbTbl.c.b_eccentricity), (BinaryCondSt, None), else_ = OrbTbl.c.eccentricity).label("eccentricity"),
            case((BinaryCondPl, OrbTbl.c.b_inclination), (BinaryCondSt, None), else_ = OrbTbl.c.inclination).label("inclination"),
            case((BinaryCondPl, OrbTbl.c.b_inclination_ecliptic), (BinaryCondSt, None), else_ = OrbTbl.c.inclination_ecliptic).label("incl_ecliptic"),
            case((BinaryCondPl, OrbTbl.c.b_ascending_node), (BinaryCondSt, None), else_ = OrbTbl.c.ascending_node).label("ascending_node"),
            case((BinaryCondPl, OrbTbl.c.b_asc_node_ecliptic), (BinaryCondSt, None), else_ = OrbTbl.c.asc_node_ecliptic).label("asc_node_ecliptic"),
            case((BinaryCondPl, OrbTbl.c.b_epoch), (BinaryCondSt, None), else_ = OrbTbl.c.epoch).label("epoch"),
            case((BinaryCondPl, OrbTbl.c.b_arg_of_pericenter), (BinaryCondSt, None), else_ = OrbTbl.c.arg_of_pericenter).label("arg_of_pericenter"),
            case((BinaryCondPl, OrbTbl.c.b_arg_of_peri_ecliptic), (BinaryCondSt, None), else_ = OrbTbl.c.arg_of_peri_ecliptic).label("arg_of_peri_ecliptic"),
            case((BinaryCondPl, OrbTbl.c.b_mean_anomaly), (BinaryCondSt, None), else_ = OrbTbl.c.mean_anomaly).label("mean_anomaly")
        ]
        SelectList += OrbitList
        JoinQuery = JoinQuery.outerjoin(OrbTbl, OrbTbl.c.object_id == Tbl.c.object_id)

    PhysList, PhysLabels = [], []
    if "physic" in Info:
        PhysCols = [Column(i, j) for i, j in [
            ["object_id",                    String(256)],
            ["abs_magn_bol",                 Double],
            ["mean_radius",                  Double],
            ["dimension_x",                  Double],
            ["dimension_y",                  Double],
            ["dimension_z",                  Double],
            ["flattening_x",                 Double],
            ["flattening_y",                 Double],
            ["flattening_z",                 Double],
            ["circumference_equatorial",     Double],
            ["circumference_meridional",     Double],
            ["surface_area",                 Double],
            ["volume",                       Double],
            ["mass",                         Double],
            ["mean_density",                 Double],
            ["age",                          Double],
            ["surface_gravity",              Double],
            ["moment_of_inertia_factor",     Double],
            ["escape_velocity",              Double],
            ["synodic_rotation_period",      Double],
            ["sidereal_rotation_period",     Double],
            ["equatorial_rotation_velocity", Double],
            ["axial_tilt",                   Double],
            ["albedo_bond",                  Double],
            ["albedo_geometric",             Double],
            ["luminosity",                   Double],
            ["temperature",                  Double],
            ["radiant_flux",                 Double],
            ["kerr_spin",                    Double],
            ["kerr_charge",                  Double],
            ["comet_total_magn",             Double],
            ["comet_total_magn_slope",       Double],
            ["esi",                          Double]
        ]]
        PhysTbl = Table("ig_physical", MetaData(), *PhysCols)
        PhysLabels = ["abs_magn_bol", "mean_radius", "dimension_x", "dimension_y", "dimension_z",
            "flattening_x", "flattening_y", "flattening_z", "circumference_equatorial", "circumference_meridional",
            "surface_area", "volume", "mass", "mean_density", "age", "surface_gravity", "moment_of_inertia_factor",
            "escape_velocity", "synodic_rotation_period", "sidereal_rotation_period", "equatorial_rotation_velocity",
            "axial_tilt", "albedo_bond", "albedo_geometric", "luminosity", "temperature", "radiant_flux",
            "kerr_spin", "kerr_charge", "comet_total_magn", "comet_total_magn_slope", "esi"]
        PhysList = [
            PhysTbl.c.abs_magn_bol, PhysTbl.c.mean_radius, 
            PhysTbl.c.dimension_x, PhysTbl.c.dimension_y, PhysTbl.c.dimension_z,
            PhysTbl.c.flattening_x, PhysTbl.c.flattening_y, PhysTbl.c.flattening_z,
            PhysTbl.c.circumference_equatorial, PhysTbl.c.circumference_meridional,
            PhysTbl.c.surface_area, PhysTbl.c.volume, PhysTbl.c.mass, PhysTbl.c.mean_density,
            PhysTbl.c.age, PhysTbl.c.surface_gravity, PhysTbl.c.moment_of_inertia_factor, PhysTbl.c.escape_velocity, 
            PhysTbl.c.synodic_rotation_period, PhysTbl.c.sidereal_rotation_period, PhysTbl.c.equatorial_rotation_velocity,
            PhysTbl.c.axial_tilt, PhysTbl.c.albedo_bond, PhysTbl.c.albedo_geometric, 
            PhysTbl.c.luminosity, PhysTbl.c.temperature, PhysTbl.c.radiant_flux,
            PhysTbl.c.kerr_spin, PhysTbl.c.kerr_charge, PhysTbl.c.comet_total_magn, PhysTbl.c.comet_total_magn_slope,
            PhysTbl.c.esi
        ]
        SelectList += PhysList
        JoinQuery = JoinQuery.outerjoin(PhysTbl, PhysTbl.c.object_id == Tbl.c.object_id)

    AtmosphereList, AtmosphereLabels = [], []
    if "atmosphere" in Info:
        AtmoCols = [Column(i, j) for i, j in [
            ["object_id",        String(256)],
            ["surface_pressure", Double],
            ["scale_height",     Double],
            ["max_surf_temp",    Double],
            ["mean_surf_temp",   Double],
            ["min_surf_temp",    Double]
        ]]
        AtmoTbl = Table("ig_atmosphere", MetaData(), *AtmoCols)
        AtmosphereLabels = ["atmosphere_pressure", "atmosphere_scale_height", 
            "max_surface_tempature", "mean_surface_tempature", "min_surface_tempature"]
        AtmosphereList = [
            AtmoTbl.c.surface_pressure.label("atmosphere_pressure"),
            AtmoTbl.c.scale_height.label("atmosphere_scale_height"),
            AtmoTbl.c.max_surf_temp.label("max_surface_tempature"),
            AtmoTbl.c.mean_surf_temp.label("mean_surface_tempature"),
            AtmoTbl.c.min_surf_temp.label("min_surface_tempature")
        ]
        SelectList += AtmosphereList
        JoinQuery = JoinQuery.outerjoin(AtmoTbl, AtmoTbl.c.object_id == Tbl.c.object_id)

    HydrosphereList, HydrosphereLabels = [], []
    if "hydrosphere" in Info:
        HydCols = [Column(i, j) for i, j in [
            ["object_id", String(256)],
            ["height",    Double],
        ]]
        HydTbl = Table("ig_hydrosphere", MetaData(), *HydCols)
        HydrosphereLabels = ["ocean_height"]
        HydrosphereList = [
            HydTbl.c.height.label("ocean_height"),
        ]
        SelectList += HydrosphereList
        JoinQuery = JoinQuery.outerjoin(HydTbl, HydTbl.c.object_id == Tbl.c.object_id)

    BiosphereList, BiosphereLabels = [], []
    if "biosphere" in Info:
        BioCols = [Column(i, j) for i, j in [
            ["object_id", String(256)],
            ["bio_class", String(64)],
            ["bio_type",  String(64)]
        ]]
        BioTbl = Table("ig_biosphere", MetaData(), *BioCols)
        BiosphereLabels = ["bio_class", "bio_type"]
        BiosphereList = [
            BioTbl.c.bio_class,
            BioTbl.c.bio_type
        ]
        SelectList += BiosphereList
        JoinQuery = JoinQuery.outerjoin(BioTbl, BioTbl.c.object_id == Tbl.c.object_id)

    MainStatement = ""
    if Namespace == "-A":
        MainStatement = str((select(*SelectList).select_from(JoinQuery))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    elif ObjectName == None or ObjectName == "":
        MainStatement = str(((select(*SelectList).select_from(JoinQuery))
            .where(SysTbl.c.namespace == Namespace))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    else:
        MainStatement = str(((select(*SelectList).select_from(JoinQuery))
            .where(SysTbl.c.namespace == Namespace)
            .where(or_(IdentTbl.c.alias == ObjectName, Tbl.c.object_id == ObjectName)))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))

    Connection = ADBCClient()
    MainFrame = ReadSQLToDataFrame(MainStatement, Connection)

    # 主表生成以后处理一对多查询

    ObjList = MainFrame["object_id"].to_list()

    Tags = QueryAnnotations(Namespace, "object", ObjList)

    IdentQuery = str((select(IdentTbl).where(IdentTbl.c.object_id.in_(ObjList)))
        .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
    IdentFrame = ReadSQLToDataFrame(IdentQuery, Connection)
    IdentFrame = IdentFrame.set_index("object_id")
    IdentDict = IdentFrame.groupby("object_id")["alias"].apply(list).to_dict()

    CompDict = None
    if "atmosphere" in Info or "hydrosphere" in Info:
        CompCols = [Column(i, j) for i, j in [
            ["object_id", String(256)],
            ["kind",      String(16)],
            ["component", String(64)],
            ["fraction",  Double]
        ]]
        CompTbl = Table("ig_composition", MetaData(), *CompCols)
        CompQuery = str((select(CompTbl).where(CompTbl.c.object_id.in_(ObjList)))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
        CompFrame = ReadSQLToDataFrame(CompQuery, Connection)
        CompFrame = CompFrame.set_index(["object_id", "kind"])
        CompDict = CompFrame.groupby(["object_id", "kind"])[["component", "fraction"]].apply(lambda x: x.to_dict('records')).to_dict()
    
    BiomeDict = None
    if "biosphere" in Info:
        BiomeCols = [Column(i, j) for i, j in [
            ["object_id", String(256)],
            ["biome",     String(64)]
        ]]
        BiomeTbl = Table("ig_biosphere_biome", MetaData(), *BiomeCols)
        BiomeQuery = str((select(BiomeTbl).where(BiomeTbl.c.object_id.in_(ObjList)))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
        BiomeFrame = ReadSQLToDataFrame(BiomeQuery, Connection)
        BiomeFrame = BiomeFrame.set_index(["object_id"])
        BiomeDict = BiomeFrame.groupby("object_id")["biome"].apply(list).to_dict()

    RingsDict = None
    if "rings" in Info:
        RingsCols = [Column(i, j) for i, j in [
            ["object_id",     String(256)],
            ["ring_type",     String(64)],
            ["inner_radius",  Double],
            ["width",         Double],
            ["thickness",     Double],
            ["rock_max_size", Double],
            ["object_count",  Integer]
        ]]
        RingsTbl = Table("ig_rings", MetaData(), *RingsCols)
        RingsQuery = str((select(RingsTbl).where(RingsTbl.c.object_id.in_(ObjList)))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
        RingsFrame = ReadSQLToDataFrame(RingsQuery, Connection)
        RingsFrame = RingsFrame.set_index(["object_id"])
        RingsDict = RingsFrame.groupby("object_id")[["ring_type", "inner_radius", "width", "thickness", "rock_max_size", "object_count"]].apply(lambda x: x.to_dict('records')).to_dict()
        RingsDict = {m: [{i: j for i, j in k.items() if notna(j)} for k in l] for m, l in RingsDict.items() if l}
        for i, j in RingsDict.items():
            for k in j:
                if k["object_count"] == 0:
                    del k["object_count"]

    SubDict = None
    if "subsystems" in Info:
        STbl = aliased(Tbl, name = "subsystems")
        SubQuery = str((select(Tbl.c.object_id, STbl.c.primary_name.label("subsystem_name"), 
            STbl.c.otype.label("subsystem_otype"), STbl.c["class"].label("subsystem_class"))
            .select_from(Tbl.join(STbl, STbl.c.parent_object_id == Tbl.c.object_id))
            .where(Tbl.c.object_id.in_(ObjList)))
            .compile(dialect = CurrentSQLVariation(), compile_kwargs = {"literal_binds": True}))
        SubFrame = ReadSQLToDataFrame(SubQuery, Connection)
        SubFrame = SubFrame.set_index("object_id")
        # SubDict = SubFrame.groupby("object_id")["subsystem_name"].apply(list).to_dict()
        SubDict = SubFrame.groupby("object_id")[["subsystem_name", "subsystem_otype", "subsystem_class"]].apply(lambda x: x.to_dict('records')).to_dict()

    Result = MainFrame[BasicLabels].to_dict(orient = 'records')

    Result = [_Dict_Insert(i, "ident", "annotations", Tags[i["object_id"]]) 
        if i["object_id"] in Tags.keys() else i for i in Result]

    for i in Result:
        if i["object_id"] in IdentDict.keys():
            i["other_designations"] = IdentDict[i["object_id"]]

    if "orbit" in Info:
        OrbitFrame = [{i: j for i, j in k.items() if notna(j)}
            for k in MainFrame[OrbitLabels].to_dict(orient = 'records')]
        for i, j in enumerate(OrbitFrame):
            if len(j) != 0:
                Result[i]["orbital_characteristics"] = j
    if "physic" in Info:
        PhysFrame = [{i: j for i, j in k.items() if notna(j)}
            for k in MainFrame[PhysLabels].to_dict(orient = 'records')]
        for i, j in enumerate(PhysFrame):
            if len(j) != 0:
                Result[i]["physical_characteristics"] = j
    if "atmosphere" in Info:
        AtmoFrame = [{i: j for i, j in k.items() if notna(j)}
            for k in MainFrame[AtmosphereLabels].to_dict(orient = 'records')]
        for i, j in enumerate(AtmoFrame):
            if len(j) != 0:
                if (Result[i]["object_id"], "Atmosphere") in CompDict.keys(): # 直接变JSON了
                    j["compositions_by_volume"] = CompDict[(Result[i]["object_id"], "Atmosphere")]
                Result[i]["atmosphere"] = j
    if "hydrosphere" in Info:
        HydroFrame = [{i: j for i, j in k.items() if notna(j)}
            for k in MainFrame[HydrosphereLabels].to_dict(orient = 'records')]
        for i, j in enumerate(HydroFrame):
            if len(j) != 0:
                if (Result[i]["object_id"], "Hydrosphere") in CompDict.keys(): # 直接变JSON了
                    j["compositions_by_volume"] = CompDict[(Result[i]["object_id"], "Hydrosphere")]
                Result[i]["hydrosphere"] = j
    if "biosphere" in Info:
        BioFrame = [{i: j for i, j in k.items() if notna(j)}
            for k in MainFrame[BiosphereLabels].to_dict(orient = 'records')]
        for i, j in enumerate(BioFrame):
            if len(j) != 0:
                if Result[i]["object_id"] in BiomeDict.keys(): # 直接变JSON了
                    j["biome"] = BiomeDict[Result[i]["object_id"]]
                Result[i]["biosphere"] = j
    if "rings" in Info:
        for i in Result:
            if i["object_id"] in RingsDict.keys():
                i["rings"] = RingsDict[i["object_id"]]
    if "subsystems" in Info:
        for i in Result:
            if i["object_id"] in SubDict.keys():
                i["sub_systems"] = SubDict[i["object_id"]]
    
    Connection.close()
    return Result

def _QueryObject(Namespace, ObjectName, OutFmt):
    _PreCheck(Namespace, ObjectName)
    FullOutputFormats = ["json", "yaml"]
    ObjectList = _QueryObject_Unchecked(Namespace, ObjectName, ["orbit", "physic", "atmosphere", "hydrosphere", "biosphere", "rings"] if OutFmt in FullOutputFormats else [])

    if len(ObjectList) == 0:
        return "没找到任何资源"

    match OutFmt:
        case "json":
            return json.dumps(ObjectList,
                ensure_ascii = False,
                indent = 4
            )
        case "yaml":
            return yaml.dump(ObjectList,
                allow_unicode = True, 
                sort_keys = False, 
                default_flow_style = False, 
                indent = 2
            )
        case "wide":
            return str(tabulate([{
                    "namespace": i["namespace"], 
                    "primary_name": i["ident"], 
                    "system": i["system"], 
                    "otype": i["otype"], 
                    "class": i["class"], 
                    "object_id": i["object_id"], 
                    "parent_object_id": i["parent_object_id"], 
                    "system_id": i["system_id"], 
                    "depth": i["depth"], 
                    "sibling_index": i["sibling_index"]
                } for i in ObjectList], 
                headers = "keys", 
                tablefmt = "plain", 
                showindex = False
            ))
        case _:
            return str(tabulate([{
                    "namespace": i["namespace"], 
                    "primary_name": i["ident"], 
                    "system": i["system"], 
                    "otype": i["otype"], 
                    "class": i["class"], 
                } for i in ObjectList], 
                headers = "keys", 
                tablefmt = "plain", 
                showindex = False
            ))

# @tool(parse_docstring = True)
def QuerySystem(SystemName:str) -> str: # 这个是给AI看的
    """查询指定系统的信息。

    根据系统名称查询系统数据，并以 JSON 格式返回。若不存在则返回“没找到任何资源”。

    Args:
        SystemName (str): 要查询的系统名称或ID（必填）。

    Returns:
        str: 命中时返回系统信息（JSON 格式的字符串）；
             未命中（系统不存在）时返回提示文本 「没找到任何资源」。
    """

    print(f"查询行星系统：{SystemName}")
    
    return _QuerySystem(GetNamespace(), SystemName, "json")

# @tool(parse_docstring = True)
def QueryAllObjectsInSystem(SystemName:str, ObjectType:Literal[
        "Barycenter", "Star", "Planet", "DwarfPlanet",
        "Moon", "DwarfMoon", "Asteroid", "Comet"
    ] | None = None) -> str: # 这个是给AI看的
    """查询指定系统内的所有物体。

    根据系统名称查询该系统下包含的全部对象，并以 TSV（制表符分隔）格式返回。若没找到匹配数据则返回“没找到任何资源”。

    行星类型（/class）字段解释：
        Ferria：铁质行星
        Terra：岩质行星（类地行星）
        Aquaria：水/冰质行星
        Carbonia：碳质行星
        Neptune / IceGiant：冰巨星
        Jupiter / GasGiant：气态行星，此值可能也会出现于恒星(otype为"Star"时)，出现于恒星时表示此物体为Free-floating gas giant(Sub-brown dwarf)
        Chthonia / HeliumGiant：氦行星
        Asteroid：小型物体（无实际意义）

    Args:
        SystemName (str): 要查询的系统名称或ID（必填）。
        ObjectType (str): 物体类型，用于进一步过滤。可选值：
                          "Barycenter"（质心）、"Star"（恒星）、"Planet"（行星）、
                          "DwarfPlanet"（矮行星）、"Moon"（卫星）、"DwarfMoon"（小卫星）、
                          "Asteroid"（小行星）、"Comet"（彗星）。
                          不指定时不限制类型。

    Returns:
        str: 该系统内所有对象的数据表，以 TSV 格式的字符串返回（列之间以制表符 \t 分隔，不含行索引）。
    """

    print(f"查询行星系统：{SystemName} 内的所有 {ObjectType if ObjectType != None and ObjectType != "" else "物体"}")

    SystemFrame = _QueryAllObjectsInSystem_Unchecked(GetNamespace(), SystemName, ObjectType)

    if len(SystemFrame) == 0:
        return "没找到任何资源"

    print(f"已查询 {len(SystemFrame)} 个物体")
    return SystemFrame.to_csv(index = False, sep = '\t')

# @tool(parse_docstring = True)
def QueryObject(ObjectName:str, SystemName:str = None, ObjectType:Literal[
        "Barycenter", "Star", "Planet", "DwarfPlanet",
        "Moon", "DwarfMoon", "Asteroid", "Comet"
    ] | None = None) -> str: # 这个是给AI看的
    """
    查询指定行星系统内某个物体的完整信息。

    用于按物体名检索该物体的轨道、物理、大气、水圈、生物圈等模块数据，
    返回格式化后的 JSON 字符串，便于直接阅读或继续解析，数据中只会包含对应物体“拥有”的属性。
    若不存在则返回“没有那个系统或物体”。
    若匹配到多个物体则返回“匹配到多个物体”和候选列表。
    适用场景：需要了解某个已知天体/物体的具体参数与属性时调用。

    所有字段的单位均遵循国际单位制，即：
        长度类字段单位为米，即面积为平方米，体积单位为立方米；
        质量类字段单位为千克，即密度单位为千克每立方米；
        时间类字段单位为秒（age为年，轨道数据的Epoch单位是JD），即重力单位为米每平方秒，速度单位为米每秒；
        光度类字段单位为瓦特；
        温度类字段单位为开氏度；
        压强类字段单位为帕斯卡；
        成分类字段为体积分数；
        角度类字段单位为度；
        所有成分的fraction为体积分数的百分比

    行星类型（/class）字段解释：
        Ferria：铁质行星
        Terra：岩质行星（类地行星）
        Aquaria：水/冰质行星
        Carbonia：碳质行星
        Neptune / IceGiant：冰巨星
        Jupiter / GasGiant：气态行星，此值可能也会出现于恒星(otype为"Star"时)，出现于恒星时表示此物体为Free-floating gas giant(Sub-brown dwarf)
        Chthonia / HeliumGiant：氦行星
        Asteroid：小型物体（无实际意义）

    环系统类型（/rings/ring_type）字段解释：
        CircumplanetaryDisk：由小行星组成的星周盘；
        SaturnELike：类似土星E环的渐变环；
        JupiterTransparent：类似木星环的暗环；
        NeptuneNarrow：类似海王星环的窄环；
        UranusSparse：类似天王星环的稀疏环；
        Colorful: 颜色鲜艳的彩色环；

    生命字段解释：
        生命类型（/biosphere/class）：Organic - 有机生命；Exotic - 奇异生命
        生物形态（/biosphere/type）：Unicellular - 单细胞；Multicellular - 多细胞
        生物群系（/biosphere/biome）：Marine - 海洋；Terrestrial - 陆地；Aerial/Floaters - 空中；Subglacial - 冰下；

    Args:
        ObjectName (str): 物体名称、别名或ID（必填）。
        SystemName (str): 行星系统名称，用于限定检索范围；不指定时搜索所有系统。
        ObjectType (str): 物体类型，用于进一步过滤。可选值：
                          "Barycenter"（质心）、"Star"（恒星）、"Planet"（行星）、
                          "DwarfPlanet"（矮行星）、"Moon"（卫星）、"DwarfMoon"（小卫星）、
                          "Asteroid"（小行星）、"Comet"（彗星）。
                          不指定时不限制类型。

    Returns:
        str: 命中时返回该物体信息的 JSON 字符串（ensure_ascii=False，indent=4）；
             匹配到多个物体时返回提示文本 「匹配到多个物体」 和候选物体列表，此时需询问用户具体指代哪一个物体；
             未命中（系统或物体不存在）时返回提示文本 「没有那个系统或物体」。
             返回的字符串里只会包含对应物体“拥有”的属性，例如只有在那个物体有“大气”时才会出现atmosphere及相关字段；
    """

    print(f"查询物体：{SystemName} -> {ObjectName} （类型：{ObjectType}）")

    ObjectDict = _QueryObject_Unchecked(GetNamespace(), ObjectName, 
        ["orbit", "physic", "atmosphere", "hydrosphere", "biosphere", "rings", "subsystems"])
    # 实测在针对彗星的生成中，部分模型扫描到以后会过度在意这个字段并影响到输出，因此在查询小行星和彗星时，直接把这个字段改掉
    for i in ObjectDict:
        if i["otype"] in ["Asteroid", "Comet"]:
            del i["class"]
    if SystemName != None:
        ObjectDict = [i for i in ObjectDict if i["system"] == SystemName]
    if ObjectType != None:
        ObjectDict = [i for i in ObjectDict if i["otype"] == ObjectType]

    print(f"已查询 {len(ObjectDict)} 个物体")

    if len(ObjectDict) == 0:
        return "没有那个系统或物体"
    elif len(ObjectDict) >= 2:
        Result = "匹配到多个物体：\n"
        for j, i in enumerate(ObjectDict, 1):
            Result += f" {j}. {i["system"]}: {i["ident"]} (Parent Body = {i["parent_object"]})\n"
        return Result
    else:
        return json.dumps(ObjectDict, ensure_ascii = False)

def GetSystem(args):
    print(_QuerySystem("-A" if args.all_namespaces else args.namespace, args.name, args.output))

def GetObject(args):
    print(_QueryObject("-A" if args.all_namespaces else args.namespace, args.name, args.output))

def _Print_Dict(Data:dict, Indent = 0, IndentInc = 4):
    MaxLength = len(max(Data.keys(), key = len)) + 3
    for Key, Value in Data.items():
        if is_dict_like(Value):
            print(f"{' ' * Indent}{(Key + ":"):{MaxLength}}")
            _Print_Dict(Value, Indent + IndentInc)
        else:
            print(f"{' ' * Indent}{(Key + ":"):{MaxLength}}{Value}")

def DescribeSystem(args):
    _PreCheck(args.namespace, args.name)
    SystemDict = _QuerySystem_Unchecked(args.namespace, args.name).to_dict(orient = 'records')
    if len(SystemDict) == 0:
        print("没找到任何资源")
        return
    for i in SystemDict:
        _Print_Dict(i)
        print()

def DescribeObject(args):
    _PreCheck(args.namespace, args.name)
    ObjectDict = _QueryObject_Unchecked(args.namespace, args.name, ["orbit", "physic", "atmosphere", "hydrosphere", "biosphere", "rings", "subsystems"])
    if len(ObjectDict) == 0:
        print("没找到任何资源")
        return
    for i in ObjectDict:
        _Print_Dict(i)
        print()

Modules = {
    "system": GetSystem,
    "object": GetObject
}

Modules1 = {
    "system": DescribeSystem,
    "object": DescribeObject
}

def GetRegister(MainArgParser):
    ParserGetter = MainArgParser.add_parser("get", help = "打印数据", formatter_class = InfoGenHelpFormatter)
    ParserGetter.add_argument("-n", "--namespace", type = str, help = "命名空间")
    ParserGetter.add_argument("resource", nargs = 1, help = "资源类型")
    ParserGetter.add_argument("-o", "--output", type = str, help = "输出格式[wide|json|yaml]")
    ParserGetter.add_argument("-A", "--all-namespaces", action = 'store_true', help = "输出全部数据")
    ParserGetter.add_argument("name", nargs = "?", help = "资源名称")
    Modules[".Parser"] = ParserGetter

def DescribeRegister(MainArgParser):
    ParserDescriber = MainArgParser.add_parser("describe", help = "打印详细数据", formatter_class = InfoGenHelpFormatter)
    ParserDescriber.add_argument("-n", "--namespace", type = str, help = "命名空间")
    ParserDescriber.add_argument("resource", nargs = 1, help = "资源类型")
    ParserDescriber.add_argument("-A", "--all-namespaces", action = 'store_true', help = "输出全部数据")
    ParserDescriber.add_argument("name", nargs = "?", help = "资源名称")
    Modules1[".Parser"] = ParserDescriber

def Get(args):
    if args.resource is None:
        print("你需要指定一个资源去获取")
        return
    if args.resource[0] in Modules:
        Modules[args.resource[0]](args)
    else:
        print(f"无效的选项：{args.resource}\n")
        Modules[".Parser"].print_help()

def Describe(args):
    if args.resource is None:
        print("你需要指定一个资源去获取")
        return
    if args.resource[0] in Modules1:
        Modules1[args.resource[0]](args)
    else:
        print(f"无效的选项：{args.resource}\n")
        Modules1[".Parser"].print_help()