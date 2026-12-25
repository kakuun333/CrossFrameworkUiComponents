#pragma once

#include <slint.h>
#include <algorithm>
#include <charconv>
#include <cmath>
#include <string>

// Slint Path accepts SVG commands. Sample only the visible intervals so the
// active stroke and the remaining track never paint over one another.
namespace progress_geometry {
constexpr double tau = 6.283185307179586;

inline double easing(double x, double x1, double y1, double x2, double y2) {
    if (x <= 0 || x >= 1) return std::clamp(x, 0., 1.);
    auto cubic = [](double t, double a, double b) {
        return t * (3 * (1 - t) * ((1 - t) * a + t * b) + t * t);
    };
    double low = 0, high = 1;
    for (int i = 0; i < 14; ++i) {
        const double t = (low + high) / 2;
        if (cubic(t, x1, x2) < x) low = t;
        else high = t;
    }
    return cubic((low + high) / 2, y1, y2);
}

inline void point(std::string &path, bool first, double x, double y) {
    path += first ? 'M' : 'L';
    char digits[64];
    for (double v : {x, y}) {
        auto end = std::to_chars(digits, digits + sizeof digits, v, std::chars_format::fixed, 2).ptr;
        path.append(digits, end);
        path += ' ';
    }
}

inline ProgressPaths draw(float width, bool circular, bool unknown, bool wavy,
                          float progress, float amplitude, float milliseconds) {
    const double time = milliseconds, phase = time / 1000;
    const double p = std::clamp<double>(progress, 0, 1);
    std::string active, track;
    if (circular) {
        const double center = wavy ? 24 : 20;
        const double radius = center - 2 - (wavy ? 1.6 : 0);
        const double perimeter = tau * radius;
        const int waves = int(std::round(perimeter / 15));
        double start = -.25, sweep = p;
        if (unknown) {
            const double cycle = std::fmod(time, 6000.);
            const double part = cycle / 1500;
            const double turn = easing(std::fmod(cycle, 1500.) / 300, .05, .7, .1, 1);
            start += cycle / 2000 + (std::floor(part) + turn) / 4;
            const double eased = easing(std::fmod(cycle, 3000.) / 3000, .2, 0, 0, 1);
            sweep = .1 + .77 * (cycle < 3000 ? eased : 1 - eased);
        }
        auto arc = [&](std::string &path, double from, double to, double height) {
            if (to <= from) return;
            const int count = int(std::ceil((to - from) * 128));
            for (int i = 0; i <= count; ++i) {
                const double f = from + (to - from) * i / count;
                const double r = radius + height * std::sin(tau * (waves * f - phase));
                const double angle = tau * (start + f);
                point(path, i == 0, center + r * std::cos(angle), center + r * std::sin(angle));
            }
        };
        const double gap = std::min(sweep, 8 / perimeter);
        if (!unknown || wavy) arc(track, sweep + gap, 1 - gap, 0);
        arc(active, 0, sweep, amplitude * 1.6);
    } else {
        const double y = wavy ? 5 : 2;
        const double end = std::max(2., width - 2.);
        const double wavelength = unknown ? 20 : 40;
        auto line = [&](std::string &path, double a, double b, double height) {
            if (b <= a) return;
            const int count = height > 0 ? int(std::ceil((b - a) * 16 / wavelength)) : 1;
            for (int i = 0; i <= count; ++i) {
                const double x = a + (b - a) * i / count;
                point(path, i == 0, x, y + height * std::sin(tau * (x / wavelength - phase)));
            }
        };
        const double cycle = std::fmod(time, 1750.);
        auto edge = [&](int delay, int duration) {
            return easing((cycle - delay) / duration, .3, 0, .8, .15);
        };
        double cursor = 2;
        auto segment = [&](double a, double b) {
            if (b <= a) return;
            const double left = std::clamp(a * width, 2., end);
            const double right = std::clamp(b * width, 2., end);
            if (right <= left) return;
            line(track, cursor, left - 8, 0);
            line(active, left, right, amplitude * 3);
            cursor = right + 8;
        };
        if (unknown) {
            segment(edge(900, 850), edge(650, 850));
            segment(edge(250, 1000), edge(0, 1000));
        } else {
            segment(0, p);
        }
        line(track, cursor, end, 0);
    }
    ProgressPaths paths;
    paths.active = slint::SharedString(active);
    paths.track = slint::SharedString(track);
    return paths;
}
} // namespace progress_geometry
