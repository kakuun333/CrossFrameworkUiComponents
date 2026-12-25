#pragma once

#include <slint.h>
#include <array>
#include <charconv>
#include <cmath>
#include <numbers>
#include <string>

// Corresponding rays interpolate without crossing. Cache the seven profiles,
// then rotate the coordinates directly for Slint's software renderer.
inline slint::SharedString loading_indicator_path(float steps, float turns) {
    constexpr double tau = 2 * std::numbers::pi;
    struct Ray { double x, y; std::array<double, 7> radii; };
    static const auto contours = [] {
        std::array<Ray, 120> samples;
        for (size_t i = 0; i < samples.size(); ++i) {
            const double a = tau * i / samples.size();
            const double x = std::abs(std::cos(a + tau / 8)), y = std::abs(std::sin(a + tau / 8));
            const double pill = 0.6 * x < 0.4 * y ? 0.6 / y : 0.4 * x + std::sqrt(0.36 - 0.16 * y * y);
            const double corner = std::acos(0.94 * std::cos(5 * (a + tau / 4))) / 5;
            samples[i] = {std::cos(a), std::sin(a), {
                0.795 + 0.205 * std::tanh(1.5 * std::cos(10 * a)) / std::tanh(1.5), // Soft burst
                0.925 + 0.075 * std::cos(9 * (a + tau / 4)), // Nine-sided cookie
                0.849 / std::cos(tau / 10 - corner), // Rounded pentagon
                pill,
                0.91 + 0.09 * std::cos(8 * a), // Sunny
                0.87 - 0.13 * std::cos(4 * a), // Four-sided cookie
                1 / std::hypot(x, y / 0.64), // Oval
            }};
        }
        return samples;
    }();

    const int step = static_cast<int>(steps);
    const double t = (steps - step) * 0.650 * std::sqrt(200.0);
    const double progress = 1 - std::exp(-0.6 * t) * (std::cos(0.8 * t) + 0.75 * std::sin(0.8 * t));
    const double angle = tau * (turns + (step + 1 + progress) / 4);
    const double c = 50 * std::cos(angle), s = 50 * std::sin(angle);
    std::string path = "M";
    path.reserve(1800);
    auto coordinate = [&](double value) {
        char buffer[24];
        const auto result = std::to_chars(buffer, buffer + sizeof buffer, value, std::chars_format::fixed, 2);
        path.append(buffer, result.ptr);
        path += ' ';
    };
    for (const auto &[x, y, radii] : contours) {
        const double r = std::lerp(radii[step % 7], radii[(step + 1) % 7], progress);
        coordinate(50 + r * (x * c - y * s));
        coordinate(50 + r * (x * s + y * c));
    }
    path += 'Z';
    return slint::SharedString(path);
}
