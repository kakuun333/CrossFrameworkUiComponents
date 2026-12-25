#pragma once

#include <slint.h>
#include <memory>
#include <string_view>
#include <vector>

// Search keeps the source order. Slint's lowercase conversion handles UTF-8 labels.
inline auto filter_search(const std::shared_ptr<slint::Model<slint::SharedString>> &items,
                          const slint::SharedString &query) {
    auto matches = std::make_shared<slint::VectorModel<slint::SharedString>>();
    const auto needle = query.to_lowercase();
    for (size_t i = 0; i < items->row_count(); ++i) {
        auto label = items->row_data(i);
        if (label && std::string_view(label->to_lowercase()).find(std::string_view(needle)) != std::string_view::npos)
            matches->push_back(*label);
    }
    return matches;
}
