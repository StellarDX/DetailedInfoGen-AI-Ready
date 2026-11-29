#pragma once

#ifndef __COMPOSITE1__
#define __COMPOSITE1__

#include "composite.h"
#include "final.h"

#include <flat_set>

using StaticPosTableType    = std::flat_map<OIDType, SEVec3>;

using PhysicalCharTableType = std::flat_map<OIDType, py::dict>;
using AtmosphereTableType   = std::flat_map<OIDType, py::dict>;
using HydrosphereTableType  = std::flat_map<OIDType, py::dict>;
using BiosphereTableType    = std::flat_map<OIDType, py::dict>;
using RingsTableType        = std::flat_map<OIDType, py::dict>;
using AccDiskTableType      = std::flat_map<OIDType, py::dict>;

extern StaticPosTableType          StaticPosTable;

extern std::unordered_set<OIDType> MinorObjectList;

void Composite1(ReturnType* Result);

#endif