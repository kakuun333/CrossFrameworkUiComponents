#pragma once

#include <slint.h>
#include <memory>
#include <string_view>

using DropdownItems = std::shared_ptr<slint::Model<VerticalMenuItem>>;

inline DropdownResults filter_dropdown(const DropdownItems &items, const slint::SharedString &selected,
                                       const slint::SharedString &query) {
    DropdownResults result{};
    auto matches = std::make_shared<slint::VectorModel<VerticalMenuItem>>();
    result.items = matches;
    result.initial = -1;
    const auto needle = query.to_lowercase();
    for (size_t i = 0; items && i < items->row_count(); ++i) {
        const auto item = items->row_data(i);
        if (!item) continue;
        if (item->id == selected) result.label = item->label;
        if (std::string_view(item->label.to_lowercase()).find(std::string_view(needle)) == std::string_view::npos)
            continue;
        if (!item->disabled && (result.initial < 0 || (query.empty() && item->id == selected)))
            result.initial = static_cast<int>(matches->row_count());
        matches->push_back(*item);
    }
    return result;
}

inline int next_dropdown_item(const DropdownItems &items, int index, int step) {
    const int count = items ? static_cast<int>(items->row_count()) : 0;
    for (int i = 0; i < count; ++i) {
        index = (index + step + count) % count;
        const auto item = items->row_data(index);
        if (item && !item->disabled) return index;
    }
    return -1;
}
