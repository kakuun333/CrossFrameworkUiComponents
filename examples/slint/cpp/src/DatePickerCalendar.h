#pragma once

#include <algorithm>
#include <chrono>
#include <ctime>
#include <string>

// Civil dates have no time zone. Consult local time only to highlight today.
namespace date_picker {
using namespace std::chrono;

inline CivilDate describe(year_month_day date) {
    if (!date.ok() || int(date.year()) < 1900 || int(date.year()) > 2100) return {};
    const auto ym = date.year() / date.month();
    const int d = unsigned(date.day()), m = unsigned(date.month()), y = int(date.year());
    static constexpr const char *months_full[] = {
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    };
    static constexpr const char *days_short[] = {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"};
    const std::string name = months_full[m - 1];
    const auto pad = [](int n) { return (n < 10 ? "0" : "") + std::to_string(n); };
    CivilDate result;
    result.year = y;
    result.month = m;
    result.day = d;
    result.offset = weekday{sys_days{ym / 1}}.c_encoding();
    result.count = unsigned((ym / last).day());
    result.iso = std::to_string(y) + "-" + pad(m) + "-" + pad(d);
    result.title = name + " " + std::to_string(y);
    result.headline = std::string(days_short[weekday{sys_days{date}}.c_encoding()]) +
                      ", " + name.substr(0, 3) + " " + std::to_string(d);
    return result;
}

inline CivilDate parse(slint::SharedString input) {
    const std::string_view s = input;
    if (s.size() != 10 || s[4] != '-' || s[7] != '-') return {};
    int n = 0;
    for (int i = 0; i < 10; ++i) {
        if (i == 4 || i == 7) continue;
        if (s[i] < '0' || s[i] > '9') return {};
        n = n * 10 + s[i] - '0';
    }
    return describe(year{n / 10000} / (n / 100 % 100) / (n % 100));
}

inline CivilDate local_today() {
    const auto now = std::time(nullptr);
    std::tm local{};
#ifdef _WIN32
    localtime_s(&local, &now);
#else
    localtime_r(&now, &local);
#endif
    return describe(year{local.tm_year + 1900} / (local.tm_mon + 1) / local.tm_mday);
}

inline CivilDate shift(CivilDate base, int month_delta, int day_delta) {
    const auto ym = year{base.year} / base.month + months{month_delta};
    const auto d = std::min(unsigned(base.day), unsigned((ym / last).day()));
    const auto result = describe(year_month_day{sys_days{ym / d} + days{day_delta}});
    return result.year ? result : base;
}

inline void bind(const DateCalendar &calendar) {
    calendar.on_parse(parse);
    calendar.on_local_today(local_today);
    calendar.on_shift(shift);
}
} // namespace date_picker
