cmake_minimum_required(VERSION 3.22.1)
project("nexus_shield" LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(
    nexus_shield
    SHARED
    nexus_shield.cpp
)

set_target_properties(nexus_shield PROPERTIES
    CXX_VISIBILITY_PRESET hidden
    VISIBILITY_INLINES_HIDDEN YES
)

find_library(log-lib log)

target_link_options(nexus_shield PRIVATE "-Wl,-z,max-page-size=16384")

target_link_libraries(
    nexus_shield
    ${log-lib}
)
