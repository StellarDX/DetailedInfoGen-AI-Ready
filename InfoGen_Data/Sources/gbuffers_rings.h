#pragma once

#ifndef __GBUF_RINGS__
#define __GBUF_RINGS__

#include <flat_map>
#include <map>

#include <pybind11/pybind11.h>

#include "Mini-NeoCSE/ISCStream.h"
#include "composite1.h"

namespace py = pybind11;

struct AccDiskDetails // 很少会用到
{
    double AccDiskRadius;
    double AccDiskThickness;
    double AccDiskTemperature;
};

struct RingsDetails
{
    SEString  Type; // "CircumPlanetaryDisc", "Halo", "SaturnELike", "JupiterTransparent", "NeptuneNarrow", "UranusSparse", "Colorful"
    SEReal    InnerRadius;
    SEReal    Width;
    SEReal    Thickness;
    SEReal    RockMaxSize;
    SEInteger ObjectCount; // 仅Type为"CircumplanetaryDisc"时有效
};

struct Rings
{
    std::vector<RingsDetails> Details;
};

using AccDiskPrevTableType = std::flat_map<OIDType, AccDiskDetails>;
using RingsPrevTableType = std::flat_map<OIDType, Rings>;

extern RingsPrevTableType RingsPrevTable;
extern AccDiskPrevTableType AccDiskPrevTable;

std::pair<RingsTableType, AccDiskTableType> gbuffers_rings();

#endif