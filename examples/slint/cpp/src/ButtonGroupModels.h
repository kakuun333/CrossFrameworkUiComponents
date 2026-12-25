#pragma once

#include <slint.h>
#include <vector>

// Slint's model handles can alias caller-owned data. Always propose a fresh model.
inline void bind_button_group_models(const ButtonGroupModels &models) {
    using Id = slint::SharedString;
    using Ids = std::shared_ptr<slint::Model<Id>>;
    models.on_contains([](const Ids &ids, const Id &id) {
        for (size_t i = 0; ids && i < ids->row_count(); ++i)
            if (ids->row_data(i) == id) return true;
        return false;
    });
    models.on_toggle([](const Ids &ids, const Id &id) -> Ids {
        std::vector<Id> next;
        bool found = false;
        for (size_t i = 0; ids && i < ids->row_count(); ++i) {
            const auto value = ids->row_data(i);
            if (value == id) found = true;
            else if (value) next.push_back(*value);
        }
        if (!found) next.push_back(id);
        return std::make_shared<slint::VectorModel<Id>>(std::move(next));
    });
}
