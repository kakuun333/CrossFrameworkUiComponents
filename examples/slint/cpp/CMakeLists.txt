cmake_minimum_required(VERSION 3.21)

project(CrossFrameworkUiComponentsExampleSlint LANGUAGES CXX)

# The application uses C++23.
set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# CMake can misdecode localized /showIncludes output when cl and the console
# use different code pages. Ninja needs the exact prefix emitted by cl.
if(CMAKE_CXX_COMPILER_ID STREQUAL "MSVC" AND CMAKE_GENERATOR MATCHES "Ninja"
   AND CMAKE_CL_SHOWINCLUDES_PREFIX MATCHES "[?]")
    set(probe_dir "${CMAKE_CURRENT_BINARY_DIR}/CMakeFiles/include-probe")
    file(MAKE_DIRECTORY "${probe_dir}")
    file(WRITE "${probe_dir}/probe.h" "\n")
    file(WRITE "${probe_dir}/probe.cpp" "#include \"probe.h\"\n")
    execute_process(
        COMMAND "${CMAKE_CXX_COMPILER}" /nologo /showIncludes /c probe.cpp
        WORKING_DIRECTORY "${probe_dir}"
        OUTPUT_VARIABLE includes ENCODING NONE
        COMMAND_ERROR_IS_FATAL ANY)
    if(includes MATCHES "([^\r\n]+: +)[A-Za-z]:[^\r\n]*probe[.]h")
        set(CMAKE_CL_SHOWINCLUDES_PREFIX "${CMAKE_MATCH_1}")
        set(CMAKE_CXX_CL_SHOWINCLUDES_PREFIX "${CMAKE_MATCH_1}")
    endif()
endif()

if(NOT EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/dependencies/slint/api/cpp/CMakeLists.txt")
    message(FATAL_ERROR
        "Missing Slint sources. Run from the repository root: "
        "git submodule update --init --recursive -- examples/slint/cpp/dependencies/slint")
endif()

add_subdirectory(
    dependencies/slint/api/cpp
    dependencies/slint
)

function(configure_ui target source caller)
    add_executable(${target} ${ARGN} ${caller})
    target_link_libraries(${target} PRIVATE Slint::Slint)
    slint_target_sources(${target} ${source})

    # Inline callbacks access fields by offset. Always recompile their callers
    # when Slint regenerates the class layout, even if include scanning fails.
    get_filename_component(ui_name "${source}" NAME_WE)
    set_property(SOURCE "${caller}" APPEND PROPERTY OBJECT_DEPENDS
        "${CMAKE_CURRENT_BINARY_DIR}/${ui_name}.h")

    # Only relocate our executables. Slint's own tools stay in the CMake tree.
    if(SLINT_EXAMPLE_OUTPUT_DIR)
        # Keep CMake's configuration names intact, but use kebab-case on disk.
        foreach(config IN ITEMS Debug Release RelWithDebInfo MinSizeRel)
            string(TOUPPER "${config}" key)
            string(REGEX REPLACE "([a-z])([A-Z])" "\\1-\\2" folder "${config}")
            string(TOLOWER "${folder}" folder)
            set_target_properties(${target} PROPERTIES
                RUNTIME_OUTPUT_DIRECTORY_${key} "${SLINT_EXAMPLE_OUTPUT_DIR}/${folder}"
                PDB_OUTPUT_DIRECTORY_${key} "${SLINT_EXAMPLE_OUTPUT_DIR}/${folder}")
        endforeach()
    endif()

    if(MSVC)
        target_compile_options(${target} PRIVATE /utf-8)
    endif()

    if(WIN32 AND BUILD_SHARED_LIBS)
        add_custom_command(TARGET ${target} POST_BUILD
            COMMAND ${CMAKE_COMMAND} -E copy_if_different
            $<TARGET_RUNTIME_DLLS:${target}> $<TARGET_FILE_DIR:${target}>
            COMMAND_EXPAND_LISTS)
    endif()
endfunction()

configure_ui(SlintExample ui/app-window.slint src/main.cpp)

if(SLINT_FEATURE_TESTING AND SLINT_FEATURE_RENDERER_SOFTWARE AND SLINT_FEATURE_BACKEND_WINIT)
    configure_ui(SlintExampleTests tests/controls.slint tests/settings.cpp EXCLUDE_FROM_ALL)
    add_dependencies(SlintExampleTests SlintExample)
    enable_testing()
    add_test(NAME SlintExample.Startup COMMAND SlintExample --smoke-test)
    set_tests_properties(SlintExample.Startup PROPERTIES TIMEOUT 15)
    add_test(NAME SlintExample.Settings COMMAND SlintExampleTests)
    # Keep the snackbar placement check independent of earlier mock clock advances.
    add_test(NAME SlintExample.ExtendedFab COMMAND SlintExampleTests --extended-fab)
    add_test(NAME SlintExample.SnackbarTimer COMMAND SlintExampleTests --snackbar-timer)
    set_tests_properties(SlintExample.Settings SlintExample.ExtendedFab PROPERTIES
        ENVIRONMENT "SLINT_BACKEND=winit-software;SLINT_SCALE_FACTOR=1")
else()
    message(STATUS "SlintExampleTests requires Slint testing, the software renderer and winit.")
endif()
