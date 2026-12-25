#pragma once

#include <slint.h>
#include <algorithm>
#include <cmath>
#include <vector>

inline void bind_list_models(const ListModels &models) {
    using Entries = std::shared_ptr<slint::Model<ListEntry>>;
    // Count crossed midpoints from the original layout, independent of animated bounds.
    models.on_destination([](const Entries &items, int from, float delta, float gap) {
        ListDestination result{from, 0.f};
        const int step = delta < 0 ? -1 : 1;
        for (int i = from + step; items && i >= 0 && i < int(items->row_count()); i += step) {
            const auto row = items->row_data(i);
            if (!row) break;
            const float height = 56 + 16 * (!row->overline.empty() + !row->supporting_text.empty());
            if (std::abs(delta) <= std::abs(result.offset) + gap + height / 2) break;
            result.index = i;
            result.offset += step * (height + gap);
        }
        return result;
    });
    // The consumer opts into a new model. Never modify the one supplied to Lists.
    models.on_moved([](const Entries &items, int from, int to) -> Entries {
        if (!items || from == to || std::min(from, to) < 0 ||
            std::max(from, to) >= int(items->row_count())) return items;
        std::vector<ListEntry> next;
        next.reserve(items->row_count());
        for (size_t i = 0; i < items->row_count(); ++i) next.push_back(items->row_data(i).value());
        const auto first = next.begin() + std::min(from, to);
        const auto last = next.begin() + std::max(from, to) + 1;
        std::rotate(first, from < to ? first + 1 : last - 1, last);
        return std::make_shared<slint::VectorModel<ListEntry>>(std::move(next));
    });
}
