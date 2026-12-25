#include "controls.h"
#include "../src/DatePickerCalendar.h"
#include "../src/LoadingIndicatorPath.h"
#include "../src/SearchFilter.h"
#include "../src/DropdownFilter.h"
#include "../src/ButtonGroupModels.h"
#include "../src/ListModels.h"
#include "../src/ProgressGeometry.h"
#include <private/slint_tests_helpers.h>
#include <cstdlib>
#include <iostream>
#include <stdexcept>
#include <string>

using namespace slint::private_api::testing;
using slint::PointerEventButton;
using slint::LogicalPosition;

#define CHECK(expr) do { if (!(expr)) throw std::runtime_error(std::to_string(__LINE__) + " " #expr); } while (false)

auto snapshot(slint::Window &window, int milliseconds = 0) {
    mock_elapsed_time(milliseconds);
    return window.take_snapshot().value();
}

using Frame = slint::SharedPixelBuffer<slint::Rgba8Pixel>;

int rgb(const Frame &frame, int x, int y) {
    const auto pixel = frame.begin()[y * frame.width() + x];
    return (pixel.r << 16) | (pixel.g << 8) | pixel.b;
}

bool near_color(int actual, int expected) {
    for (int shift : {0, 8, 16})
        if (std::abs(((actual >> shift) & 255) - ((expected >> shift) & 255)) > 2) return false;
    return true;
}

void click(slint::Window &window, slint::Point<float> position) {
    LogicalPosition point(position);
    window.dispatch_pointer_move_event(point);
    window.dispatch_pointer_press_event(point, PointerEventButton::Left);
    window.dispatch_pointer_release_event(point, PointerEventButton::Left);
}

void test_click_away() {
    auto ui = MainWindow::create();
    ui->show();
    auto &window = ui->window();
    snapshot(window, 200);
    const auto initial = ui->get_settings();
    const slint::Point<float> targets[] = {
        {131, 30}, {496, 301},             // Window background and card gap
        {219, 60}, {286, 60}, {296, 455}, // Icon, heading and setting label
        {718, 247}, {718, 323},           // Disabled fields
        {536, 395}, {762, 455}, {556, 847}, // Disabled checkbox, switch and button
    };
    for (int top : {219, 295}) {
        const int indicator = top == 219 ? top + 54 : top + 1;
        for (auto target : targets) {
            click(window, {446, float(top + 32)});
            CHECK(rgb(snapshot(window, 160), 466, indicator) == 0x6750a4);
            click(window, target);
            CHECK(rgb(snapshot(window, 160), 466, indicator) != 0x6750a4);
            window.dispatch_key_press_event("Z");
            window.dispatch_key_release_event("Z");
            CHECK(ui->get_settings() == initial);
        }
    }
    // The header is stacked above the settings so its overlays can cover the fields.
    window.dispatch_key_press_event("\t");
    window.dispatch_key_release_event("\t");
    CHECK(rgb(snapshot(window, 160), 466, 273) == 0x6750a4);

    // A selection drag that ends outside the editor is not a background press.
    const LogicalPosition start({276, 255}), end({131, 255});
    window.dispatch_pointer_move_event(start);
    window.dispatch_pointer_press_event(start, PointerEventButton::Left);
    window.dispatch_pointer_move_event(end);
    window.dispatch_pointer_release_event(end, PointerEventButton::Left);
    CHECK(rgb(snapshot(window, 160), 466, 273) == 0x6750a4);
    ui->hide();
}

void test_themes() {
    auto ui = MainWindow::create();
    ui->show();
    auto &window = ui->window();
    const auto initial = ui->get_settings();
    snapshot(window);
    // Drive the system preference without changing the developer's desktop.
    auto &theme = ui->global<Theme>();
    theme.set_system_dark(true);
    CHECK(rgb(snapshot(window), 0, 0) == 0x141218);
    theme.set_system_dark(false);
    CHECK(rgb(snapshot(window), 0, 0) == 0xfef7ff);
    click(window, {753, 60});
    snapshot(window);
    auto frame = snapshot(window, 400);
    CHECK(rgb(frame, 0, 0) == 0x141218);
    CHECK(rgb(frame, 57, 93) == 0xf2b8b5);
    CHECK(rgb(frame, 50, 212) == 0xf2b8b5);
    CHECK(rgb(frame, 186, 300) == 0x1d1b20);
    CHECK(rgb(frame, 466, 239) == 0x36343b);
    CHECK(rgb(frame, 466, 315) == 0x1d1b20);
    CHECK(rgb(frame, 466, 295) == 0x938f99);
    CHECK(rgb(frame, 217, 295) == 0x1d1b20); // Inside the notch, before the first glyph.
    CHECK(rgb(frame, 210, 390) == 0x211f26);
    CHECK(rgb(frame, 232, 395) == 0x381e72);
    CHECK(rgb(frame, 460, 439) == 0xd0bcff);
    CHECK(rgb(frame, 214, 847) == 0xd0bcff);
    click(window, {683, 60});
    theme.set_system_dark(true);
    CHECK(rgb(snapshot(window, 400), 0, 0) == 0xfef7ff);
    click(window, {613, 60});
    CHECK(rgb(snapshot(window, 400), 0, 0) == 0x141218);
    theme.set_system_dark(false);
    CHECK(rgb(snapshot(window, 400), 0, 0) == 0xfef7ff);
    CHECK(ui->get_settings() == initial);
    ui->hide();
}

void test_settings() {
    auto ui = MainWindow::create();
    int saves = 0;
    Settings saved{};
    ui->on_save_changes([&](Settings value) {
        saved = value;
        ++saves;
    });
    ui->show();
    auto &window = ui->window();
    const auto frame = snapshot(window, 200);
    std::cout << frame.width() << " x " << frame.height() << std::endl;
    CHECK(frame.width() == 896 && frame.height() == 912);
    CHECK((ui->get_settings() == Settings{true, true, false, false, "Player 1", true, false, false, 60, -20, 20, 80}));
    CHECK(rgb(frame, 0, 0) == 0xfef7ff);
    CHECK(rgb(frame, 180, 300) == 0xf7f2fa && rgb(frame, 811, 300) == 0xf7f2fa);
    // Check the panel boundary, then sample the window outside the elevation shadow.
    CHECK(rgb(frame, 179, 300) != 0xf7f2fa && rgb(frame, 812, 300) != 0xf7f2fa);
    CHECK(rgb(frame, 170, 300) == 0xfef7ff && rgb(frame, 821, 300) == 0xfef7ff);
    int top = 0;
    while (top < 300 && rgb(frame, 496, top) != 0xf7f2fa) ++top;
    std::cout << "Card top " << top << std::endl;
    CHECK(top == 21);
    CHECK(rgb(frame, 180, top) == 0xfef7ff);
    CHECK(rgb(frame, 496, 911 - top) == 0xf7f2fa);
    CHECK(rgb(frame, 219, top + 32) == 0x1d1b20);
    const int field = top + 24 + 30 + 24 + 56 + 24 + 20 + 20;
    const int outlined = field + 56 + 20;
    const int channels = outlined + 56 + 20;
    const int first = channels + 48 + 20;
    CHECK(rgb(frame, 466, field + 20) == 0xe6e0e9);
    CHECK(rgb(frame, 466, field + 55) == 0x49454f);
    CHECK(rgb(frame, 466, outlined + 20) == 0xf7f2fa);
    CHECK(rgb(frame, 466, outlined) == 0x79747e);
    for (int y : {field, outlined}) {
        const int fill = rgb(frame, 770, y + 20);
        if (y == field) CHECK(fill != 0xf7f2fa && fill != rgb(frame, 466, y + 20));
        else CHECK(fill == 0xf7f2fa);
        click(window, {770, float(y + 32)});
        window.dispatch_key_press_event("X");
        window.dispatch_key_release_event("X");
        CHECK(ui->get_settings().profile_name == "Player 1");
    }
    click(window, {446, float(field + 36)});
    window.dispatch_key_press_event("2");
    window.dispatch_key_release_event("2");
    CHECK(ui->get_settings().profile_name == "Player 12");
    CHECK(rgb(snapshot(window, 160), 466, field + 54) == 0x6750a4);
    click(window, {446, float(outlined + 28)});
    window.dispatch_key_press_event("3");
    window.dispatch_key_release_event("3");
    CHECK(ui->get_settings().profile_name == "Player 123");
    CHECK(rgb(snapshot(window, 160), 466, outlined + 1) == 0x6750a4);
    // The mixed group is next in the tab order. Space selects both channels.
    CHECK(rgb(frame, 232, channels + 24) == 0xffffff);
    CHECK(rgb(frame, 232, channels + 20) == 0x6750a4);
    window.dispatch_key_press_event("\t");
    window.dispatch_key_release_event("\t");
    snapshot(window);
    const int group_surface = rgb(frame, 232, channels + 9);
    CHECK(rgb(snapshot(window, 120), 232, channels + 9) != group_surface);
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(ui->get_settings().email && ui->get_settings().sms);
    click(window, {232, float(channels + 24)});
    CHECK(!ui->get_settings().email && !ui->get_settings().sms);
    snapshot(window);
    CHECK(rgb(snapshot(window, 120), 232, channels + 9) != group_surface);
    click(window, {261, float(channels + 24)}); // Click the "All" caption.
    CHECK(ui->get_settings().email && ui->get_settings().sms);
    snapshot(window);
    CHECK(rgb(snapshot(window, 120), 232, channels + 9) == group_surface);
    click(window, {261, float(channels + 24)});
    click(window, {417, float(channels + 24)});
    CHECK(!ui->get_settings().email && ui->get_settings().sms);
    click(window, {536, float(channels + 24)});
    CHECK(!ui->get_settings().email && ui->get_settings().sms);
    CHECK(rgb(frame, 460, first) == 0x6750a4);
    CHECK(rgb(frame, 460, first + 52) == 0x6750a4);
    CHECK(rgb(frame, 460, first + 104) == 0x79747e);
    // The outer curve blends from the card to the stroke without any light fill leaking out.
    bool antialiased = false;
    for (int x = 432; x < 484; ++x) {
        const int red = rgb(frame, x, first + 104) >> 16;
        CHECK(red >= 0x79 && red <= 0xf7);
        antialiased |= red > 0x79 && red < 0xf7;
    }
    CHECK(antialiased);
    const int radio = first + 3 * 52;
    const int slider = radio + 68;
    const int balance = slider + 48;
    const int range = balance + 48;
    const int button = range + 68;
    CHECK(rgb(frame, 232, radio + 24) == 0x6750a4);
    CHECK(rgb(frame, 370, radio + 24) == 0xf3edf7);
    CHECK(rgb(frame, 301, slider + 20) == 0x6750a4);
    CHECK(rgb(frame, 403, slider + 20) == 0xe8def8);
    CHECK(rgb(frame, 369, slider + 8) == 0x6750a4);
    CHECK(rgb(frame, 289, balance + 20) == 0xe8def8);
    CHECK(rgb(frame, 341, balance + 20) == 0x6750a4);
    CHECK(rgb(frame, 376, balance + 20) == 0xe8def8);
    CHECK(rgb(frame, 291, range + 20) == 0xe8def8);
    CHECK(rgb(frame, 351, range + 20) == 0x6750a4);
    CHECK(rgb(frame, 416, range + 20) == 0xe8def8);
    click(window, {627, float(balance + 24)});
    click(window, {686, float(range + 24)});
    CHECK(ui->get_settings().balance == -20 && ui->get_settings().range_end == 80);
    click(window, {674, float(radio + 24)});
    click(window, {728, float(slider + 24)});
    CHECK(!ui->get_settings().mono && ui->get_settings().volume == 60);
    CHECK(rgb(frame, 214, button + 20) == 0x6750a4);
    const int dimmed = rgb(frame, 518, button + 20);
    CHECK(near_color(dimmed, 0xe1dde4)); // On-surface at 10% over the low card.
    // Disabled switches keep their independent track treatment.
    CHECK(rgb(frame, 744, first + 16) != rgb(frame, 744, first + 68));
    click(window, {546, float(button + 20)});
    for (int row = 0; row < 3; ++row) {
        click(window, {762, float(first + 16 + row * 52)});
        click(window, {458, float(first + 16 + row * 52)});
    }
    CHECK((ui->get_settings() == Settings{false, false, true, false, "Player 123", false, true, false, 60, -20, 20, 80}));
    CHECK(saves == 0);
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    key("\t");
    key("\xef\x9c\x83"); // RightArrow selects Mono.
    CHECK(ui->get_settings().mono);
    click(window, {232, float(radio + 24)});
    CHECK(!ui->get_settings().mono);
    click(window, {406, float(radio + 24)}); // Mono caption.
    CHECK(ui->get_settings().mono);
    key("\t");
    key("\xef\x9c\x83");
    CHECK(ui->get_settings().volume == 70);
    key("\xef\x9c\xa9"); // Home
    CHECK(ui->get_settings().volume == 0);
    key("\xef\x9c\xab"); // End
    CHECK(ui->get_settings().volume == 100);
    click(window, {311, float(slider + 24)});
    CHECK(ui->get_settings().volume == 20);
    const LogicalPosition start({311, float(slider + 24)}), end({398, float(slider + 24)});
    window.dispatch_pointer_press_event(start, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 150), 310, slider - 38) == 0x322f35);
    window.dispatch_pointer_move_event(end);
    CHECK(rgb(snapshot(window), 398, slider - 38) == 0x322f35);
    CHECK(rgb(snapshot(window), 310, slider - 38) != 0x322f35);
    window.dispatch_pointer_release_event(end, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 100), 398, slider - 38) != 0x322f35);
    CHECK(ui->get_settings().volume == 80);
    key("\t");
    key("\xef\x9c\xab"); // End on the centered slider.
    CHECK(ui->get_settings().balance == 50);
    CHECK(rgb(snapshot(window), 381, balance + 20) == 0x6750a4);
    key("\t");
    key("\xef\x9c\x83"); // RightArrow on the first handle.
    CHECK(ui->get_settings().range_start == 30 && ui->get_settings().range_end == 80);
    key("\t");
    key("\xef\x9c\xa9"); // Home on the second handle stops at the first.
    CHECK(ui->get_settings().range_end == 30);
    const LogicalPosition upper({415, float(range + 24)}), lower({293, float(range + 24)});
    window.dispatch_pointer_move_event(upper);
    window.dispatch_pointer_press_event(upper, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 150), 413, range - 38) == 0x322f35);
    window.dispatch_pointer_release_event(upper, PointerEventButton::Left);
    snapshot(window);
    snapshot(window, 100);
    CHECK(ui->get_settings().range_end == 90);
    window.dispatch_pointer_move_event(lower);
    window.dispatch_pointer_press_event(lower, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 150), 295, range - 38) == 0x322f35);
    CHECK(rgb(snapshot(window), 413, range - 38) != 0x322f35);
    window.dispatch_pointer_release_event(lower, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 40), 295, range - 12) != 0xf7f2fa);
    CHECK(rgb(snapshot(window, 60), 295, range - 12) == 0xf7f2fa);
    CHECK(ui->get_settings().range_start == 10);
    key("\xef\x9c\xab"); // End on the first handle stops at its sibling.
    CHECK(ui->get_settings().range_start == 90 && ui->get_settings().range_end == 90);
    key("\t");
    key("\t");
    CHECK(near_color(rgb(snapshot(window, 160), 214, button + 20), 0x7662ad)); // Keyboard focus.
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(saves == 1 && saved == ui->get_settings());
    click(window, {256, float(button + 20)});
    CHECK(saves == 2 && saved == ui->get_settings());
    ui->hide();
}

void test_bottom_sheet() {
    auto ui = BottomSheetFixture::create();
    ui->global<Theme>().set_system_dark(false);
    int dismissals = 0, outside = 0;
    ui->on_dismissed([&] { ++dismissals; });
    ui->on_background_activated([&] { ++outside; });
    ui->show();
    auto &window = ui->window();
    auto settle = [&] { snapshot(window); return snapshot(window, 800); };
    auto drag = [&](float from, float to) {
        const LogicalPosition start({180, from}), end({180, to});
        window.dispatch_pointer_move_event(start);
        window.dispatch_pointer_press_event(start, PointerEventButton::Left);
        snapshot(window, 32);
        window.dispatch_pointer_move_event(end);
        snapshot(window, 32);
        window.dispatch_pointer_release_event(end, PointerEventButton::Left);
        return settle();
    };
    CHECK(rgb(settle(), 180, 400) == 0xffffff);
    ui->set_open(true);
    snapshot(window);
    const auto entering = snapshot(window, 48);
    CHECK(rgb(entering, 180, 300) == 0xffffff && rgb(entering, 180, 620) != 0xffffff);
    auto frame = settle();
    CHECK(rgb(frame, 180, 236) == 0x49454f && rgb(frame, 180, 400) == 0xe8def8);
    CHECK(rgb(frame, 1, 213) != 0xf7f2fa);
    click(window, {60, 100});
    CHECK(outside == 1 && dismissals == 0);
    frame = drag(236, 332);
    CHECK(rgb(frame, 180, 400) == 0xffffff && rgb(frame, 90, 620) == 0xf7f2fa);
    frame = drag(608, 500);
    CHECK(rgb(frame, 180, 400) == 0xe8def8);
    drag(236, 635);
    CHECK(dismissals == 1 && ui->get_open()); // Caller may reject dismissal.
    ui->set_modal(true);
    CHECK(rgb(settle(), 60, 100) != 0xffffff);
    click(window, {60, 100});
    CHECK(outside == 1 && dismissals == 2);
    window.dispatch_key_press_event("\x1b");
    window.dispatch_key_release_event("\x1b");
    CHECK(dismissals == 3);
    click(window, {324, 284});
    CHECK(dismissals == 4);
    ui->set_open(false);
    snapshot(window);
    CHECK(rgb(snapshot(window, 48), 180, 620) != 0xffffff);
    CHECK(rgb(settle(), 180, 620) == 0xffffff);
    set_reduced_motion(true);
    ui->set_open(true);
    CHECK(rgb(snapshot(window), 180, 400) == 0xe8def8);
    ui->set_open(false);
    CHECK(rgb(snapshot(window), 180, 400) == 0xffffff);
    set_reduced_motion(false);
    ui->hide();
    std::cout << "Bottom sheet passed\n";
}

void test_demos() {
    auto ui = MainWindow::create();
    date_picker::bind(ui->global<DateCalendar>());
    bind_button_group_models(ui->global<ButtonGroupModels>());
    bind_list_models(ui->global<ListModels>());
    ui->global<DropdownFilter>().on_matches(filter_dropdown);
    ui->global<DropdownFilter>().on_next_enabled(next_dropdown_item);
    float line_time = -1, ring_time = -1;
    ui->global<ProgressGeometry>().on_draw([&](float width, bool ring, bool unknown, bool wavy,
                                               float progress, float amplitude, float time) {
        if (wavy && amplitude > 0) (ring ? ring_time : line_time) = time;
        return progress_geometry::draw(width, ring, unknown, wavy, progress, amplitude, time);
    });
    ui->set_theme_mode(ThemeMode::Light);
    ui->show();
    auto &window = ui->window();
    auto settle = [&]() {
        snapshot(window);
        return snapshot(window, 650);
    };
    settle();
    for (int visit = 0; visit < 2; ++visit) {
        line_time = ring_time = -1;
        click(window, {48, 282});
        settle();
        CHECK(ui->get_page() == "demos" && !ui->get_sheet_open());
        CHECK(line_time >= 0 && ring_time >= 0);
        const auto line_start = line_time, ring_start = ring_time;
        snapshot(window, 250);
        CHECK(line_time > line_start && ring_time > ring_start);
        if (visit == 0) {
            click(window, {48, 102});
            settle();
            CHECK(ui->get_page() == "home");
        }
    }
    click(window, {182, 209}); // A custom cover cell.
    settle();
    click(window, {242, 784}); // Open sheet.
    CHECK(rgb(settle(), 720, 500) == 0xfef7ff);
    CHECK(ui->get_sheet_open() && !ui->get_sheet_modal());
    click(window, {700, 132});
    settle();
    CHECK(ui->get_sheet_details());
    click(window, {815, 874});
    CHECK(rgb(settle(), 720, 500) == 0xf7f2fa);
    CHECK(ui->get_sheet_modal() && ui->get_sheet_details());
    click(window, {612, 36});
    settle();
    CHECK(!ui->get_sheet_details() && ui->get_sheet_open());
    click(window, {48, 102});
    settle();
    CHECK(!ui->get_sheet_open() && ui->get_page() == "demos");
    // Scroll the gap between columns. Each picker has its own card below the first screen.
    window.dispatch_pointer_scroll_event(LogicalPosition({496, 560}), 0, -1600);
    const auto pickers = settle();
    int bottom = 895;
    while (bottom > 300 && rgb(pickers, 300, bottom) != 0x79747e) --bottom;
    CHECK(bottom > 300);
    for (int i = 1; i <= 2; ++i) CHECK(rgb(pickers, 300, bottom - i * 68) == 0x79747e);
    // The middle field opens a centered date dialog above the navigation rail.
    click(window, {300, float(bottom - 96)});
    CHECK(rgb(settle(), 40, 720) != rgb(pickers, 40, 720));
    click(window, {40, 720});
    settle();
    int dial = 800;
    while (dial > 550 && rgb(pickers, 544, dial) != 0x6750a4) --dial;
    CHECK(dial > 550);
    click(window, {544, float(dial - 12)});
    settle();
    CHECK(ui->get_time_open() && !ui->get_sheet_open());
    click(window, {40, 720});
    settle();
    CHECK(!ui->get_time_open());
    click(window, {48, 102});
    CHECK(ui->get_page() == "home");
    ui->hide();
    std::cout << "Demos page and cover selection sheet passed" << std::endl;
}

void test_button_group() {
    auto ui = ButtonGroupFixture::create();
    bind_button_group_models(ui->global<ButtonGroupModels>());
    ui->global<Theme>().set_system_dark(false);
    int changes = 0, actions = 0;
    std::shared_ptr<slint::Model<slint::SharedString>> requested;
    ui->on_change([&](auto ids) { ++changes; requested = ids; });
    ui->on_action([&](auto id) { if (id == "left") ++actions; });
    auto &window = ui->window();
    ui->show();
    auto settle = [&] { snapshot(window); return snapshot(window, 650); };
    const LogicalPosition center({160, 90});
    CHECK(rgb(settle(), 111, 90) == 0xffffff);
    window.dispatch_pointer_move_event(center);
    window.dispatch_pointer_press_event(center, PointerEventButton::Left);
    CHECK(rgb(settle(), 111, 90) != 0xffffff); // Press borrows width on both sides.
    window.dispatch_pointer_release_event(center, PointerEventButton::Left);
    CHECK(changes == 1 && requested->row_count() == 1 && requested->row_data(0).value() == "center");
    CHECK(ui->get_selected_ids()->row_count() == 0);
    ui->set_selected_ids(requested);
    ui->set_required(true);
    ui->set_variant(ButtonGroupVariant::Connected);
    window.dispatch_pointer_move_event(LogicalPosition({1, 1}));
    auto connected = settle();
    CHECK(rgb(connected, 113, 72) == 0xffffff); // Selected center has round ends.
    CHECK(rgb(connected, 160, 75) == 0x625b71);
    click(window, {160, 90});
    CHECK(changes == 1);
    click(window, {50, 90});
    CHECK(changes == 2 && requested->row_count() == 1 && requested->row_data(0).value() == "left");
    ui->set_selected_ids(requested);
    ui->set_mode(ButtonGroupSelection::Multiple);
    click(window, {260, 90});
    CHECK(changes == 3 && requested->row_count() == 2 && ui->get_selected_ids()->row_count() == 1);
    ui->set_selected_ids(requested);
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(changes == 4 && requested->row_count() == 1 && requested->row_data(0).value() == "left");
    ui->set_selected_ids(requested);
    click(window, {50, 90});
    CHECK(changes == 4);
    ui->set_required(false);
    click(window, {50, 90});
    CHECK(changes == 5 && requested->row_count() == 0);
    ui->set_mode(ButtonGroupSelection::None);
    click(window, {50, 90});
    ui->set_disabled(true);
    click(window, {50, 90});
    CHECK(actions == 1 && changes == 5);
    for (const auto [size, height] : { std::pair{ButtonGroupSize::Xs, 32}, {ButtonGroupSize::S, 40},
                                       {ButtonGroupSize::M, 56}, {ButtonGroupSize::L, 96}, {ButtonGroupSize::Xl, 136} }) {
        ui->set_size(size);
        const auto frame = settle();
        CHECK(rgb(frame, 160, 90 - height / 2) != 0xffffff);
        CHECK(rgb(frame, 160, 89 - height / 2) == 0xffffff);
    }
    ui->hide();
}

void test_carousel() {
    auto ui = CarouselFixture::create();
    ui->show();
    auto &window = ui->window();
    int proposals = 0, requested = -1;
    ui->on_proposal([&](int index) { requested = index; ++proposals; });
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    auto settled = [&] {
        snapshot(window);
        return snapshot(window, 400);
    };
    const int gap = 0xff00ff;
    const auto multi = settled();
    CHECK(rgb(multi, 254, 100) == gap && rgb(multi, 240, 100) != gap);
    click(window, {330, 100});
    CHECK(requested == 2 && proposals == 1 && ui->get_current_index() == 1);
    const auto pointer_focus = snapshot(window);
    CHECK(rgb(pointer_focus, 254, 1) == gap); // No stroke across the viewport.
    key("\xef\x9c\x83"); // Right
    CHECK(requested == 2 && proposals == 2);
    const auto keyboard_focus = snapshot(window);
    CHECK(rgb(keyboard_focus, 254, 1) == gap);
    CHECK(rgb(keyboard_focus, 120, 60) != rgb(pointer_focus, 120, 60));
    CHECK(rgb(keyboard_focus, 330, 60) == rgb(pointer_focus, 330, 60));
    window.dispatch_pointer_press_event(LogicalPosition({190, 100}), PointerEventButton::Left);
    CHECK(rgb(snapshot(window), 120, 60) == rgb(pointer_focus, 120, 60));
    window.dispatch_pointer_move_event(LogicalPosition({70, 100}));
    CHECK(rgb(snapshot(window), 254, 100) != gap);
    window.dispatch_pointer_release_event(LogicalPosition({70, 100}), PointerEventButton::Left);
    CHECK(requested == 2 && proposals == 3);
    CHECK(rgb(settled(), 254, 100) == gap); // The host declined the request.
    ui->set_layout(CarouselLayout::Uncontained);
    CHECK(rgb(settled(), 254, 100) == gap);
    ui->set_layout(CarouselLayout::UncontainedMultiAspectRatio);
    CHECK(rgb(settled(), 164, 100) == gap);
    ui->set_layout(CarouselLayout::Hero);
    CHECK(rgb(settled(), 400, 100) == gap);
    ui->set_centered(true);
    CHECK(rgb(settled(), 60, 100) == gap);
    ui->set_centered(false);
    ui->set_layout(CarouselLayout::CenterAlignedHero);
    auto center = settled();
    CHECK(rgb(center, 60, 100) == gap && rgb(center, 420, 100) == gap);
    ui->set_layout(CarouselLayout::FullScreen);
    auto full = settled();
    CHECK(rgb(full, 60, 100) != gap && rgb(full, 420, 100) != gap);
    key("\xef\x9c\x81"); // Down
    CHECK(requested == 2 && proposals == 4);
    ui->set_current_index(2);
    CHECK(rgb(settled(), 240, 100) != rgb(full, 240, 100));
    window.dispatch_pointer_press_event(LogicalPosition({250, 160}), PointerEventButton::Left);
    window.dispatch_pointer_move_event(LogicalPosition({250, 40}));
    CHECK(rgb(snapshot(window), 250, 80) == gap);
    window.dispatch_pointer_release_event(LogicalPosition({250, 40}), PointerEventButton::Left);
    CHECK(requested == 3 && proposals == 5);
    ui->hide();
    std::cout << "Carousel passed" << std::endl;
}

void test_divider() {
    auto ui = DividerFixture::create();
    ui->global<Theme>().set_mode(ThemeMode::Light);
    ui->show();
    auto &window = ui->window();
    const auto frame = snapshot(window);
    for (int x = 0; x < 160; ++x) {
        CHECK(rgb(frame, x, 12) == 0xcac4d0);
        if (x == 80) continue;
        CHECK(rgb(frame, x, 36) == (x >= 16 && x < 136 ? 0xcac4d0 : 0xfef7ff));
        CHECK(rgb(frame, x, 60) == 0xfef7ff);
    }
    for (int y = 0; y < 96; ++y) {
        CHECK(rgb(frame, 80, y) == (y >= 8 && y < 84 ? 0xcac4d0 : 0xfef7ff));
        if (y != 12 && y != 36) CHECK(rgb(frame, 81, y) == 0xfef7ff);
    }
    ui->global<Theme>().set_mode(ThemeMode::Dark);
    ui->set_rtl(true);
    const auto dark = snapshot(window);
    CHECK(rgb(dark, 23, 36) != 0x49454f && rgb(dark, 24, 36) == 0x49454f);
    CHECK(rgb(dark, 143, 36) == 0x49454f && rgb(dark, 144, 36) != 0x49454f);
    ui->hide();
    std::cout << "Divider passed" << std::endl;
}

void test_dialog() {
    auto ui = MainWindow::create();
    ui->set_theme_mode(ThemeMode::Light);
    ui->show();
    auto &window = ui->window();
    const auto initial = ui->get_settings();
    auto open = [&](float y) {
        click(window, {510, 60});
        snapshot(window);
        snapshot(window, 650);
        click(window, {460, y});
        snapshot(window);
        snapshot(window, 650);
        CHECK(ui->get_dialog_open());
    };
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    snapshot(window, 250);
    open(304);
    click(window, {250, 450}); // Inside the surface.
    CHECK(ui->get_dialog_open());
    click(window, {48, 150}); // Scrim blocks the navigation rail.
    CHECK(!ui->get_dialog_open() && ui->get_page() == "home");
    snapshot(window);
    open(304);
    key("\n"); // Cancel receives focus first.
    CHECK(!ui->get_dialog_open());
    snapshot(window);
    open(304);
    key("\t");
    key("\t");
    snapshot(window);
    key("\n"); // Tab after Reset wraps back to Cancel.
    CHECK(!ui->get_dialog_open());
    auto modified = initial;
    modified.profile_name = "Unsaved name";
    ui->set_theme_mode(ThemeMode::Dark);
    ui->set_settings(modified);
    snapshot(window);
    open(304);
    // A 420px surface has a 24px end inset and two 88px actions separated by 8px.
    const auto footer = snapshot(window);
    CHECK(rgb(footer, 330, 509) == 0x2b2930 && rgb(footer, 542, 509) == 0x2b2930);
    click(window, {330, 509}); // Empty footer space must not activate Reset.
    CHECK(ui->get_dialog_open() && ui->get_settings() == modified);
    click(window, {542, 509}); // Gap between the two actions.
    CHECK(ui->get_dialog_open() && ui->get_settings() == modified);
    click(window, {494, 509}); // Cancel.
    CHECK(!ui->get_dialog_open() && ui->get_settings() == modified);
    snapshot(window);
    open(304);
    click(window, {590, 509}); // Reset.
    CHECK(!ui->get_dialog_open() && ui->get_settings() == initial);
    ui->set_theme_mode(ThemeMode::Light);
    snapshot(window);
    open(208);
    CHECK(rgb(snapshot(window), 48, 150) == 0xfef7ff);
    click(window, {240, 32}); // The title is not part of Apply.
    CHECK(ui->get_dialog_open());
    click(window, {240, 150});
    key("x");
    CHECK(ui->get_settings() == initial);
    key("\x1b");
    CHECK(!ui->get_dialog_open() && ui->get_settings() == initial);
    snapshot(window);
    open(208);
    click(window, {240, 150});
    key("y");
    click(window, {845, 32});
    CHECK(!ui->get_dialog_open());
    CHECK(ui->get_settings().profile_name.size() == initial.profile_name.size() + 1);
    ui->hide();

    // On a narrow surface the long labels use separate right-aligned rows.
    auto narrow = DialogFixture::create();
    narrow->show();
    auto &small = narrow->window();
    snapshot(small, 250);
    click(small, {205, 192});
    CHECK(narrow->get_cancellations() == 1 && narrow->get_confirmations() == 0);
    click(small, {205, 216}); // Vertical gap.
    CHECK(narrow->get_cancellations() == 1 && narrow->get_confirmations() == 0);
    click(small, {205, 240});
    CHECK(narrow->get_cancellations() == 1 && narrow->get_confirmations() == 1);
    narrow->hide();
    std::cout << "Dialog passed" << std::endl;
}

// FemtoVG creates its OpenGL canvas on the first draw, before snapshots are available.
void show_overlay_window(slint::Window &window, bool transforms) {
    if (transforms) {
        const auto error = window.set_rendering_notifier(
            [first = true](slint::RenderingState state, slint::GraphicsAPI) mutable {
                if (first && state == slint::RenderingState::AfterRendering) {
                    first = false;
                    slint::quit_event_loop();
                }
            });
        CHECK(!error);
    }
    window.show();
    if (transforms) slint::run_event_loop();
}

void test_vertical_menu(bool transforms) {
    auto ui = MainWindow::create();
    ui->set_theme_mode(ThemeMode::Light);
    int saves = 0;
    ui->on_save_changes([&](Settings) { ++saves; });
    auto &window = ui->window();
    show_overlay_window(window, transforms);
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    snapshot(window, 250);
    const auto initial = ui->get_settings();
    click(window, {458, 455});
    CHECK(ui->get_settings() != initial);
    auto settled = [&]() {
        snapshot(window);
        return snapshot(window, 650);
    };
    const auto before = snapshot(window);
    const auto closed = rgb(before, 490, 110);
    const LogicalPosition trigger({510, 60});
    window.dispatch_pointer_move_event(trigger);
    settled();
    window.dispatch_pointer_press_event(trigger, PointerEventButton::Left);
    snapshot(window);
    const auto trigger_wave = snapshot(window, 48);
    CHECK(rgb(trigger_wave, 510, 60) < rgb(trigger_wave, 486, 60));
    window.dispatch_pointer_release_event(trigger, PointerEventButton::Left);
    snapshot(window);
    const auto opening = snapshot(window, 32);
    const auto entering = rgb(opening, 490, 110);
    CHECK(entering != closed && entering != 0xf3edf7);
    // With native transforms the left edge starts inset, then overshoots.
    // Software keeps the final bounds throughout the fade.
    CHECK((rgb(opening, 322, 110) == rgb(before, 322, 110)) == transforms);
    const auto peak = snapshot(window, 104);
    const auto opened = settled();
    // A native overshoot extends the surface past its resting left edge.
    CHECK(near_color(rgb(peak, 310, 110), 0xf3edf7) == transforms);
    CHECK(!near_color(rgb(opened, 310, 110), 0xf3edf7));
    CHECK(rgb(opened, 312, 110) == 0xf3edf7);
    CHECK(rgb(opened, 490, 110) == 0xf3edf7);
    click(window, {460, 160}); // Disabled Save a copy.
    CHECK(rgb(settled(), 490, 110) == 0xf3edf7 && saves == 0);
    key("\xef\x9c\x81"); // Down to the unavailable action.
    const int focused = 0xe5ddef; // 10% primary on the light menu surface.
    const auto disabled_focus = snapshot(window);
    CHECK(near_color(rgb(disabled_focus, 490, 141), focused));
    CHECK(near_color(rgb(disabled_focus, 490, 160), focused));
    CHECK(rgb(disabled_focus, 490, 110) == 0xf3edf7);
    key(" ");
    CHECK(saves == 0 && ui->get_settings() != initial);
    key("\xef\x9c\xab"); // End
    key("\n");
    CHECK(ui->get_dialog_open() && ui->get_settings() != initial);
    settled();
    key("\x1b");
    CHECK(!ui->get_dialog_open() && ui->get_settings() != initial);
    key("\xef\x9c\x80");
    settled();
    key("\n");
    settled();
    key("\t");
    key("\n");
    CHECK(!ui->get_dialog_open() && ui->get_settings() == initial);
    key(" ");
    settled();
    key("\x1b");
    snapshot(window);
    const auto exiting = rgb(snapshot(window, 32), 490, 110);
    CHECK(exiting != closed && exiting != 0xf3edf7);
    key(" "); // Reopen while the exit is still running.
    CHECK(near_color(rgb(settled(), 490, 110), focused));
    key("\x1b");
    const auto returned = settled();
    CHECK(rgb(returned, 490, 110) == closed);
    CHECK(near_color(rgb(returned, 483, 60), rgb(returned, 490, 60)));
    CHECK(rgb(returned, 490, 60) != rgb(before, 490, 60));
    key("\xef\x9c\x80"); // Up opens at the last item.
    CHECK(near_color(rgb(settled(), 490, 304), focused));
    key("\xef\x9c\x81"); // Down wraps to the first.
    CHECK(near_color(rgb(snapshot(window), 490, 93), focused));
    key("\t");
    CHECK(rgb(settled(), 490, 110) == closed);
    set_reduced_motion(true);
    click(window, {500, 60});
    CHECK(rgb(snapshot(window), 490, 110) == 0xf3edf7);
    click(window, {120, 30});
    CHECK(rgb(snapshot(window), 490, 110) == closed && saves == 0);
    set_reduced_motion(false);
    click(window, {500, 60});
    settled();
    const LogicalPosition save({468, 110});
    window.dispatch_pointer_move_event(save);
    snapshot(window);
    const auto hover = rgb(snapshot(window, 24), 468, 110);
    CHECK(hover < 0xf3edf7 && hover > rgb(settled(), 468, 110));
    window.dispatch_pointer_press_event(save, PointerEventButton::Left);
    snapshot(window);
    const auto wave = snapshot(window, 40);
    CHECK(rgb(wave, 468, 110) < rgb(wave, 328, 110));
    window.dispatch_pointer_release_event(save, PointerEventButton::Left);
    click(window, {460, 110});
    CHECK(saves == 1);
    ui->hide();
}

void test_tooltips() {
    auto ui = MainWindow::create();
    ui->set_theme_mode(ThemeMode::Light);
    ui->show();
    auto &window = ui->window();
    CHECK(rgb(snapshot(window, 100), 613, 84) != 0x322f35);
    window.dispatch_pointer_move_event(LogicalPosition({613, 60}));
    snapshot(window);
    CHECK(rgb(snapshot(window, 200), 613, 84) != 0x322f35);
    snapshot(window, 350); // Hover delay elapsed. The surface starts transparent.
    const auto entering = rgb(snapshot(window, 60), 613, 84);
    CHECK(entering != 0x322f35 && entering != 0xf7f2fa);
    CHECK(rgb(snapshot(window, 100), 613, 84) == 0x322f35);
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    snapshot(window);
    // Sample across the leave grace period and the fade, independent of the timer tick.
    bool saw_fade = false;
    for (int elapsed = 25; elapsed <= 275; elapsed += 25) {
        const int color = rgb(snapshot(window, 25), 613, 84);
        if (color == 0xf7f2fa) break;
        saw_fade |= color != 0x322f35;
    }
    CHECK(saw_fade);
    CHECK(rgb(snapshot(window), 613, 84) == 0xf7f2fa);
    const LogicalPosition dark({753, 60});
    window.dispatch_pointer_move_event(dark);
    window.dispatch_pointer_press_event(dark, PointerEventButton::Left);
    snapshot(window);
    snapshot(window, 550);
    CHECK(rgb(snapshot(window, 160), 753, 84) == 0x322f35);
    window.dispatch_pointer_release_event(dark, PointerEventButton::Left);
    CHECK(ui->get_theme_mode() == ThemeMode::Light);
    click(window, {550, 60});
    snapshot(window);
    CHECK(rgb(snapshot(window, 160), 410, 98) == 0xf3edf7);
    window.dispatch_key_press_event("\t");
    window.dispatch_key_release_event("\t");
    CHECK(rgb(snapshot(window), 410, 98) == 0xf3edf7);
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    snapshot(window);
    CHECK(rgb(snapshot(window, 110), 410, 98) != 0xf3edf7);
    click(window, {550, 60});
    snapshot(window);
    CHECK(rgb(snapshot(window, 160), 410, 98) == 0xf3edf7);
    window.dispatch_key_press_event("\x1b");
    window.dispatch_key_release_event("\x1b");
    snapshot(window);
    const int fading = rgb(snapshot(window, 50), 410, 98);
    CHECK(fading != 0xf3edf7 && fading != 0xf7f2fa);
    click(window, {550, 60}); // Reverse the in-flight exit from its current opacity.
    CHECK(rgb(snapshot(window), 410, 98) == fading);
    CHECK(rgb(snapshot(window, 160), 410, 98) == 0xf3edf7);
    click(window, {120, 30});
    snapshot(window);
    CHECK(rgb(snapshot(window, 110), 410, 98) != 0xf3edf7);
    set_reduced_motion(true);
    click(window, {550, 60});
    CHECK(rgb(snapshot(window), 410, 98) == 0xf3edf7);
    click(window, {120, 30});
    CHECK(rgb(snapshot(window), 410, 98) != 0xf3edf7);
    set_reduced_motion(false);
    ui->hide();
}

void test_snackbar(bool transforms) {
    auto ui = SnackbarFixture::create();
    int actions = 0, dismissals = 0;
    ui->on_action([&] { ++actions; });
    ui->on_dismiss([&] { ++dismissals; });
    ui->global<Theme>().set_system_dark(false);
    auto &window = ui->window();
    show_overlay_window(window, transforms);
    auto frame = snapshot(window, 5000);
    CHECK(rgb(frame, 24, 120) == 0x322f35 && dismissals == 0);
    const LogicalPosition undo({218, 140});
    window.dispatch_pointer_move_event(undo);
    snapshot(window);
    const int hover = rgb(snapshot(window, 300), 218, 128);
    CHECK(hover != 0x322f35);
    window.dispatch_pointer_press_event(undo, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 90), 218, 128) != hover);
    window.dispatch_pointer_release_event(undo, PointerEventButton::Left);
    CHECK(actions == 1 && dismissals == 0);
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(actions == 2);
    click(window, {276, 140});
    CHECK(dismissals == 1 && ui->get_open());
    ui->set_open(false);
    snapshot(window);
    const int fading = rgb(snapshot(window, 36), 160, 140);
    CHECK(fading != 0x322f35 && fading != 0xffffff);
    click(window, {218, 140});
    CHECK(actions == 2);
    ui->set_open(true); // Interrupt exit without restarting at zero opacity.
    CHECK(rgb(snapshot(window), 160, 140) == fading);
    CHECK(rgb(snapshot(window, 700), 160, 140) == 0x322f35);
    ui->set_open(false);
    snapshot(window);
    CHECK(rgb(snapshot(window, 700), 160, 140) == 0xffffff);
    ui->set_open(true);
    snapshot(window);
    frame = snapshot(window, 36);
    CHECK(rgb(frame, 160, 140) != 0xffffff && rgb(frame, 160, 140) != 0x322f35);
    const auto center = rgb(frame, 160, 140);
    CHECK((rgb(frame, 24, 140) != center) == transforms);
    CHECK((rgb(frame, 295, 140) != center) == transforms);
    // The last pixel inside the final dismiss button is outside the scaled bar.
    click(window, {295, 140});
    const int expected_dismissals = transforms ? 1 : 2;
    CHECK(dismissals == expected_dismissals);
    snapshot(window, 700);
    set_reduced_motion(true);
    ui->set_open(false);
    CHECK(rgb(snapshot(window), 160, 140) == 0xffffff);
    ui->set_duration_ms(1000);
    ui->set_open(true);
    ui->global<Theme>().set_system_dark(true);
    CHECK(rgb(snapshot(window), 24, 120) == 0xe6e0e9);
    set_reduced_motion(false);
    window.dispatch_pointer_move_event(LogicalPosition({270, 140}));
    snapshot(window);
    snapshot(window, 2000); // Hover keeps Undo available.
    CHECK(dismissals == expected_dismissals);
    window.dispatch_pointer_move_event(LogicalPosition({4, 4}));
    snapshot(window);
    snapshot(window, 1100);
    CHECK(dismissals == expected_dismissals + 1);
    ui->hide();
}

void test_snackbar_timer() {
    // Winit uses wall time for deadlines. Use a single clock for deadlines and ticks here.
    slint::cbindgen_private::slint_testing_init_backend();
    auto ui = SnackbarFixture::create();
    int dismissals = 0;
    ui->on_dismiss([&] { ++dismissals; });
    ui->show();
    mock_elapsed_time(5000);
    CHECK(dismissals == 0);
    ui->set_duration_ms(1000);
    mock_elapsed_time(0);
    mock_elapsed_time(600);
    ui->set_message("Another item removed");
    mock_elapsed_time(0);
    mock_elapsed_time(700); // Let the outgoing surface finish both springs.
    mock_elapsed_time(600);
    CHECK(dismissals == 0);
    mock_elapsed_time(500);
    CHECK(dismissals == 1);
    mock_elapsed_time(2000); // A host can decline the request.
    CHECK(dismissals == 1);
    ui->set_message("Last message");
    mock_elapsed_time(0);
    mock_elapsed_time(500);
    ui->set_open(false);
    mock_elapsed_time(0);
    mock_elapsed_time(2000);
    CHECK(dismissals == 1);
    ui->hide();
}

void test_badge() {
    auto ui = BadgeFixture::create();
    ui->show();
    ui->set_label("8");
    CHECK(ui->get_badge_width() == 16 && ui->get_badge_height() == 16);
    ui->set_label("999");
    const auto digits = ui->get_badge_width();
    ui->set_label("999+");
    const auto maximum = snapshot(ui->window());
    CHECK(ui->get_badge_width() > digits && ui->get_badge_height() == 16);
    ui->set_label("1000");
    const auto overflow = snapshot(ui->window());
    for (int y = 0; y < 180; ++y)
        for (int x = 0; x < 320; ++x)
            CHECK(rgb(overflow, x, y) == rgb(maximum, x, y));
    ui->set_label("Oversize");
    CHECK(ui->get_badge_width() == 6 && ui->get_badge_height() == 6);
    ui->set_label("");
    CHECK(ui->get_badge_width() == 6 && ui->get_badge_height() == 6);
    ui->hide();
}

void drag_popup_thumb(slint::Window &window, float x, float start, float end) {
    const LogicalPosition from({x, start}), to({x, end});
    window.dispatch_pointer_move_event(from);
    window.dispatch_pointer_press_event(from, PointerEventButton::Left);
    window.dispatch_pointer_move_event(to);
    CHECK(rgb(snapshot(window, 400), int(x), int(end)) == 0x6750a4);
    window.dispatch_pointer_release_event(to, PointerEventButton::Left);
}

void test_exposed_dropdown_menu() {
    auto ui = DropdownFixture::create();
    ui->global<DropdownFilter>().on_matches(filter_dropdown);
    ui->global<DropdownFilter>().on_next_enabled(next_dropdown_item);
    int count = 0;
    ui->on_proposal([&](slint::SharedString id) { CHECK(id == "c"); ++count; });
    ui->show();
    auto &window = ui->window();
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    snapshot(window);
    CHECK(ui->get_value() == "Apple");
    click(window, {48, 44});
    CHECK(ui->get_expanded());
    key("x");
    CHECK(ui->get_value() == "Apple");
    key("\xef\x9c\x81");
    key("\n");
    CHECK(!ui->get_expanded() && count == 1 && ui->get_value() == "Apple");
    ui->set_editable(true);
    snapshot(window);
    click(window, {270, 44});
    key("Z");
    key("\n");
    CHECK(ui->get_expanded() && ui->get_value() == "Z" && count == 1);
    key("\x1b");
    CHECK(!ui->get_expanded() && ui->get_value() == "Apple");
    click(window, {48, 44});
    key("C");
    key("h");
    key("\n");
    CHECK(!ui->get_expanded() && count == 2);
    click(window, {270, 44});
    snapshot(window, 400);
    click(window, {60, 155}); // Disabled Berry.
    CHECK(ui->get_expanded() && count == 2);
    click(window, {60, 200});
    CHECK(!ui->get_expanded() && count == 3);
    click(window, {48, 44});
    key("x");
    click(window, {10, 320});
    CHECK(!ui->get_expanded() && ui->get_value() == "Apple" && count == 3);
    ui->set_long_list(true);
    click(window, {48, 44});
    snapshot(window);
    snapshot(window, 500);
    drag_popup_thumb(window, 288, 100, 320);
    CHECK(ui->get_expanded() && count == 3);
    key("F");
    CHECK(ui->get_value() == "F" && ui->get_expanded());
    key("\x1b");
    ui->set_disabled(true);
    snapshot(window);
    click(window, {48, 44});
    CHECK(!ui->get_expanded() && count == 3);
    ui->hide();
    std::cout << "ExposedDropdownMenu passed" << std::endl;
}

void test_time_picker() {
    auto ui = TimeFixture::create();
    ui->show();
    auto &window = ui->window();
    snapshot(window);
    click(window, {272, 60}); // PM
    CHECK(ui->get_hour() == 21);
    click(window, {261, 228}); // 3 PM
    CHECK(ui->get_hour() == 15 && ui->get_minute() == 30);
    snapshot(window, 520);
    click(window, {160, 127}); // Automatically advanced to minutes
    CHECK(ui->get_minute() == 0 && ui->get_hour() == 15);
    ui->set_full_day(true);
    snapshot(window);
    click(window, {160, 162}); // Inner ring at midnight
    CHECK(ui->get_hour() == 0);
    click(window, {226, 228}); // Inner ring at 15
    CHECK(ui->get_hour() == 15);
    click(window, {160, 388}); // Enter time
    snapshot(window);
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    key("2");
    key("4");
    CHECK(!ui->get_valid() && ui->get_hour() == 2);
    key("\b");
    key("3");
    CHECK(ui->get_valid() && ui->get_hour() == 23);
    click(window, {160, 136}); // Use dial
    ui->set_disabled(true);
    snapshot(window);
    click(window, {160, 162});
    CHECK(ui->get_hour() == 23);
    ui->hide();
}

void test_scroll_field() {
    auto ui = ScrollFixture::create();
    ui->show();
    auto &window = ui->window();
    int count = 0, next = -1;
    ui->on_proposal([&](int n) { ++count; next = n; });
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    snapshot(window);
    click(window, {48, 15});
    CHECK(count == 0);
    click(window, {48, 103});
    CHECK(count == 1 && next == 1 && ui->get_value() == 0);
    ui->set_looping(true);
    click(window, {48, 15});
    CHECK(count == 2 && next == 59);
    ui->set_value(59);
    click(window, {48, 105});
    CHECK(count == 3 && next == 0);
    click(window, {48, 60});
    key("2");
    key("7");
    key("\n");
    CHECK(count == 4 && next == 27);
    click(window, {48, 60});
    key("8");
    key("\x1b");
    CHECK(count == 4);
    ui->set_value(20);
    ui->set_step(5);
    click(window, {48, 60});
    key("7");
    key("\n");
    CHECK(count == 4);
    window.dispatch_pointer_press_event(LogicalPosition({48, 108}), PointerEventButton::Left);
    window.dispatch_pointer_move_event(LogicalPosition({48, 8}));
    window.dispatch_pointer_release_event(LogicalPosition({48, 8}), PointerEventButton::Left);
    CHECK(count == 5 && next == 30);
    ui->set_disabled(true);
    snapshot(window);
    const auto resting = snapshot(window, 200);
    auto check_disabled_rows = [&]() {
        const auto frame = snapshot(window);
        for (int y = 0; y < 120; ++y)
            for (int x = 0; x < 96; ++x)
                CHECK(rgb(frame, x, y) == rgb(resting, x, y));
        CHECK(count == 5 && ui->get_value() == 20);
    };
    const LogicalPosition start({48, 108}), end({48, 38});
    window.dispatch_pointer_scroll_event(start, 0, -64);
    window.dispatch_pointer_press_event(start, PointerEventButton::Left);
    window.dispatch_pointer_move_event(end);
    check_disabled_rows();
    window.dispatch_pointer_release_event(end, PointerEventButton::Left);
    click(window, {48, 15});
    check_disabled_rows();
    ui->set_disabled(false);
    snapshot(window);
    window.dispatch_pointer_press_event(start, PointerEventButton::Left);
    window.dispatch_pointer_move_event(end);
    snapshot(window);
    ui->set_disabled(true);
    snapshot(window);
    check_disabled_rows();
    window.dispatch_pointer_release_event(end, PointerEventButton::Left);
    check_disabled_rows();
    ui->set_disabled(false);
    snapshot(window);
    window.dispatch_pointer_scroll_event(start, 0, -64);
    CHECK(count == 6 && next == 25);
    ui->hide();
    std::cout << "ScrollField passed" << std::endl;
}

void test_list_scrolling() {
    auto ui = ListScrollFixture::create();
    bind_list_models(ui->global<ListModels>());
    ui->global<Theme>().set_system_dark(false);
    int moves = 0, target = -1;
    ui->on_moved([&](auto id, int from, int to) {
        CHECK(id == "a" && from == 0);
        ++moves;
        target = to;
    });
    ui->show();
    auto &window = ui->window();
    auto move = [&](float y) { window.dispatch_pointer_move_event(LogicalPosition({282, y})); };
    auto hold = [&](int ticks) {
        snapshot(window);
        for (int i = 0; i < ticks; ++i) snapshot(window, 16);
        return ui->get_offset();
    };
    snapshot(window);
    move(108);
    window.dispatch_pointer_press_event(LogicalPosition({282, 108}), PointerEventButton::Left);
    CHECK(ui->get_dragging());
    // The reserved scrollbar leaves a 296px viewport. Neither edge may be clipped.
    snapshot(window);
    const auto lifted = snapshot(window, 500);
    CHECK(rgb(lifted, 150, 108) == 0xffd8e4);
    for (int x : {4, 291}) {
        for (int y : {84, 131}) CHECK(rgb(lifted, x, y) != 0xffd8e4);
    }
    move(219);
    CHECK(hold(5) == 0);
    move(230); // 10 px below the viewport, stationary pointer
    const auto slow = hold(10);
    CHECK(slow > 0 && slow < 22);
    move(260); // 40 px below, four times faster
    const auto fast = hold(10);
    CHECK(fast - slow > 3 * slow && fast - slow < 5 * slow);
    move(190);
    CHECK(hold(6) == fast);
    move(40);
    CHECK(hold(5) < fast);
    CHECK(hold(20) == 0);
    move(280);
    CHECK(hold(40) == 308 && moves == 0);
    window.dispatch_pointer_release_event(LogicalPosition({282, 280}), PointerEventButton::Left);
    CHECK(moves == 1 && target == 7 && !ui->get_dragging());
    hold(40);
    move(180);
    window.dispatch_pointer_press_event(LogicalPosition({282, 180}), PointerEventButton::Left);
    move(40);
    const auto before = hold(5);
    CHECK(before < 308);
    ui->set_disabled(true);
    CHECK(hold(5) == before);
    window.dispatch_key_press_event("\x1b");
    window.dispatch_key_release_event("\x1b");
    ui->set_disabled(false);
    CHECK(hold(5) == before && !ui->get_dragging());
    window.dispatch_pointer_release_event(LogicalPosition({282, 40}), PointerEventButton::Left);
    CHECK(moves == 1);
    ui->hide();
}

void test_lists() {
    test_list_scrolling();
    auto ui = ListsFixture::create();
    bind_list_models(ui->global<ListModels>());
    ui->global<Theme>().set_system_dark(false);
    int activations = 0, details = 0;
    slint::SharedString last;
    ui->on_primary([&](auto id) { ++activations; last = id; });
    ui->on_details([&](auto id) { ++details; last = id; });
    ui->show();
    auto &window = ui->window();
    auto start = snapshot(window);
    CHECK(ui->get_extent() == 216);
    CHECK(rgb(start, 5, 5) == 0xfef7ff);
    ui->set_variant(ListVariant::Segmented);
    snapshot(window);
    auto segmented = snapshot(window, 550);
    CHECK(ui->get_extent() == 220);
    CHECK(rgb(segmented, 2, 2) == 0xffffff && rgb(segmented, 160, 57) == 0xffffff);
    CHECK(rgb(segmented, 5, 63) == 0xfef7ff);
    click(window, {292, 28});
    CHECK(details == 1 && activations == 0 && last == "blue");
    click(window, {120, 88});
    CHECK(activations == 1 && last == "day" && ui->get_selected().empty());
    click(window, {120, 180});
    CHECK(activations == 1 && details == 1);
    snapshot(window, 600);
    ui->set_selected("day");
    snapshot(window);
    const auto middle = rgb(snapshot(window, 45), 240, 90);
    CHECK(middle != 0xfef7ff && middle != 0xe8def8);
    const auto selected = snapshot(window, 550);
    CHECK(rgb(selected, 240, 90) == 0xe8def8 && rgb(selected, 2, 60) == 0xffffff);
    set_reduced_motion(true);
    ui->set_selected("blue");
    CHECK(rgb(snapshot(window), 180, 20) == 0xe8def8);
    set_reduced_motion(false);
    int moves = 0, source = -1, destination = -1;
    ui->on_moved([&](auto id, int from, int to) {
        ++moves;
        last = id;
        source = from;
        destination = to;
    });
    auto grab = [&](float y) {
        const LogicalPosition point({292, y});
        window.dispatch_pointer_move_event(point);
        window.dispatch_pointer_press_event(point, PointerEventButton::Left);
    };
    auto move = [&](float y) { window.dispatch_pointer_move_event(LogicalPosition({292, y})); };
    auto drop = [&](float y) {
        window.dispatch_pointer_release_event(LogicalPosition({292, y}), PointerEventButton::Left);
    };
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
    };
    ui->set_reorderable(true);
    snapshot(window, 600);
    click(window, {240, 28});
    CHECK(details == 2 && last == "blue");
    grab(180); // Disabled row
    move(24);
    drop(24);
    CHECK(!ui->get_dragging() && moves == 0);
    move(94);
    snapshot(window);
    const auto hover = snapshot(window, 500);
    // The 48px circle is flush with the trailing edge and clear at the corners.
    CHECK(near_color(rgb(hover, 282, 94), 0xece5ed));
    CHECK(rgb(hover, 276, 77) == 0xfef7ff);
    grab(94);
    CHECK(ui->get_dragging());
    snapshot(window);
    const auto lifting = snapshot(window, 45);
    CHECK(rgb(lifting, 160, 94) != 0xfef7ff && rgb(lifting, 160, 94) != 0xffd8e4);
    CHECK(rgb(lifting, 4, 60) == rgb(lifting, 160, 94));
    const auto lifted = snapshot(window, 500);
    CHECK(rgb(lifted, 160, 94) == 0xffd8e4);
    for (int x : {4, 315}) {
        for (int y : {60, 127}) CHECK(rgb(lifted, x, y) != 0xffd8e4);
    }
    CHECK(near_color(rgb(lifted, 282, 94), 0xefc7d4));
    CHECK(rgb(lifted, 274, 94) != 0x6750a4);
    move(40);
    snapshot(window);
    const auto raised = snapshot(window, 600);
    CHECK(rgb(raised, 160, 36) == 0xffd8e4);
    CHECK(rgb(raised, 160, 100) == 0xe8def8);
    key("\x1b");
    drop(40);
    CHECK(!ui->get_dragging() && moves == 0);
    snapshot(window, 600);
    grab(94);
    move(94);
    drop(94);
    CHECK(moves == 0);
    grab(94);
    move(30);
    drop(30);
    CHECK(moves == 1 && last == "day" && source == 1 && destination == 0);
    CHECK(ui->get_first_id() == "blue" && !ui->get_dragging()); // Owner declined
    snapshot(window, 600);
    ui->set_accept_move(true);
    grab(94);
    move(168);
    snapshot(window);
    snapshot(window, 500);
    drop(168);
    CHECK(moves == 2 && last == "day" && source == 1 && destination == 2);
    CHECK(ui->get_last_id() == "day" && ui->get_selected() == "blue");
    // A replacement model must preserve the lifted paint until the spring settles.
    CHECK(rgb(snapshot(window), 160, 168) == 0xffd8e4);
    const auto settling = rgb(snapshot(window, 45), 160, 168);
    CHECK(settling != 0xffd8e4 && settling != 0xfef7ff);
    const auto released = snapshot(window, 600);
    CHECK(rgb(released, 160, 168) == 0xfef7ff && rgb(released, 274, 184) != 0x6750a4);
    key("\xef\x9c\x81"); // Down at the end
    CHECK(moves == 2);
    key("\xef\x9c\x80"); // Focus follows Daybreak
    CHECK(moves == 3 && last == "day" && source == 2 && destination == 1);
    CHECK(rgb(snapshot(window, 600), 274, 94) == 0x6750a4); // Keyboard focus ring
    set_reduced_motion(true);
    grab(28);
    move(200);
    CHECK(rgb(snapshot(window), 160, 190) == 0xffd8e4);
    drop(200);
    CHECK(moves == 4 && last == "blue" && source == 0 && destination == 2);
    CHECK(ui->get_last_id() == "blue" && rgb(snapshot(window), 160, 190) == 0xe8def8);
    CHECK(activations == 1 && details == 2);
    click(window, {240, 190});
    CHECK(details == 3 && last == "blue");
    grab(190);
    move(36);
    ui->set_reorderable(false);
    snapshot(window);
    drop(36);
    CHECK(!ui->get_dragging() && moves == 4);
    set_reduced_motion(false);
    ui->hide();
    std::cout << "Lists passed" << std::endl;
}

void test_grid_view() {
    auto ui = GridFixture::create();
    bind_button_group_models(ui->global<ButtonGroupModels>());
    ui->global<Theme>().set_system_dark(false);
    ui->show();
    auto &window = ui->window();
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
        snapshot(window, 20);
    };
    auto first = snapshot(window);
    CHECK(ui->get_actual_columns() == 3 && ui->get_rendered() == 12);
    CHECK(rgb(first, 24, 24) == 0xf3edf7);
    const LogicalPosition point({20, 20});
    window.dispatch_pointer_move_event(point);
    snapshot(window);
    const auto hover = rgb(snapshot(window, 200), 24, 24);
    CHECK(hover != rgb(first, 24, 24));
    window.dispatch_pointer_press_event(point, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 200), 24, 24) != hover);
    window.dispatch_pointer_release_event(point, PointerEventButton::Left);
    window.dispatch_pointer_move_event(LogicalPosition({130, 20}));
    snapshot(window);
    CHECK(ui->get_selected()->row_count() == 1 && ui->get_selected()->row_data(0).value() == "id0");
    CHECK(rgb(snapshot(window, 200), 1, 40) == 0x6750a4);
    click(window, {150, 20});
    CHECK(ui->get_selected()->row_count() == 1 && ui->get_selected()->row_data(0).value() == "id1");
    ui->set_mode(GridSelection::Multiple);
    key("\xef\x9c\x81"); // Down
    key(" ");
    CHECK(ui->get_selected()->row_count() == 2 && ui->get_selected()->row_data(1).value() == "id4");
    key(" ");
    CHECK(ui->get_selected()->row_count() == 1);
    key("\xef\x9c\xab"); // End
    CHECK(ui->get_first() > 9980 && ui->get_rendered() <= 12);
    key(" ");
    CHECK(ui->get_selected()->row_data(1).value() == "id9999");
    key("\xef\x9c\xa9"); // Home
    CHECK(ui->get_first() == 0);
    CHECK(rgb(snapshot(window), 137, 40) == 0x6750a4);
    ui->set_columns(2);
    snapshot(window);
    CHECK(ui->get_actual_columns() == 2 && ui->get_rendered() == 8);
    ui->set_custom(true);
    CHECK(rgb(snapshot(window), 42, 20) == 0x119977);
    click(window, {42, 20});
    CHECK(ui->get_selected()->row_count() == 3);
    ui->set_count(0);
    snapshot(window);
    CHECK(ui->get_rendered() == 0);
    ui->hide();
    std::cout << "GridView passed" << std::endl;
}

void test_scroll_view() {
    auto ui = ScrollViewFixture::create();
    ui->show();
    auto &window = ui->window();
    snapshot(window);
    // A 168px track with an 84px thumb maps to 200px of vertical travel.
    window.dispatch_pointer_press_event(LogicalPosition({228, 20}), PointerEventButton::Left);
    window.dispatch_pointer_move_event(LogicalPosition({228, 62}));
    snapshot(window);
    CHECK(std::abs(ui->get_vertical() - 100) < 1);
    window.dispatch_pointer_move_event(LogicalPosition({228, 175}));
    window.dispatch_pointer_release_event(LogicalPosition({228, 175}), PointerEventButton::Left);
    snapshot(window);
    CHECK(ui->get_vertical() == 200);
    click(window, {190, 188});
    snapshot(window);
    CHECK(ui->get_horizontal() == 240);
    CHECK(ui->get_vertical() == 200);
    ui->set_disabled(true);
    snapshot(window);
    click(window, {228, 12});
    CHECK(ui->get_vertical() == 200);
    ui->set_disabled(false);
    ui->set_passive(true);
    snapshot(window);
    click(window, {228, 12});
    CHECK(ui->get_vertical() == 200);
    ui->set_total(100);
    snapshot(window);
    CHECK(ui->get_vertical() == 0);
    ui->hide();
}

void test_split_button() {
    auto ui = SplitButtonFixture::create();
    ui->show();
    auto &window = ui->window();
    const int heights[] = {32, 40, 56, 96, 136};
    int index = 0;
    for (auto size : {SplitButtonSize::ExtraSmall, SplitButtonSize::Small, SplitButtonSize::Medium,
                      SplitButtonSize::Large, SplitButtonSize::ExtraLarge}) {
        ui->set_size(size);
        snapshot(window, 450);
        CHECK(ui->get_control_height() == heights[index++]);
    }
    ui->set_size(SplitButtonSize::Small);
    snapshot(window, 450);
    const slint::Point<float> more({float(ui->get_control_width() - 4), 40});
    click(window, {40, 40});
    CHECK(ui->get_activations() == 1 && !ui->get_expanded());
    click(window, more);
    snapshot(window);
    CHECK(ui->get_expanded() && ui->get_activations() == 1);
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
        snapshot(window);
    };
    key("\x1b");
    CHECK(!ui->get_expanded());
    key("\xef\x9c\x80"); // Up opens on the last related action.
    snapshot(window, 500);
    CHECK(ui->get_expanded());
    key("\n");
    CHECK(!ui->get_expanded() && ui->get_selection() == "profile" && ui->get_activations() == 1);
    set_reduced_motion(true);
    click(window, more);
    snapshot(window);
    CHECK(ui->get_expanded());
    click(window, {70, 96});
    CHECK(!ui->get_expanded() && ui->get_selection() == "home");
    ui->set_disabled(true);
    snapshot(window);
    click(window, more);
    click(window, {40, 40});
    CHECK(!ui->get_expanded() && ui->get_activations() == 1);
    set_reduced_motion(false);
    ui->hide();
    std::cout << "SplitButton passed" << std::endl;
}

void test_search() {
    auto ui = MainWindow::create();
    ui->set_theme_mode(ThemeMode::Light);
    ui->global<SearchFilter>().on_matches(filter_search);
    ui->global<DropdownFilter>().on_matches(filter_dropdown);
    ui->global<DropdownFilter>().on_next_enabled(next_dropdown_item);
    ui->show();
    auto &window = ui->window();
    const auto initial = ui->get_settings();
    auto key = [&](const char *text) {
        window.dispatch_key_press_event(text);
        window.dispatch_key_release_event(text);
        snapshot(window);
    };
    snapshot(window, 200);
    click(window, {330, 127});
    snapshot(window);
    CHECK(ui->get_search_expanded() && ui->get_match_count() > 5);
    const int before = rgb(snapshot(window, 30), 490, 190);
    const int entering = rgb(snapshot(window, 70), 490, 190);
    const int open = rgb(snapshot(window, 450), 490, 190);
    CHECK(open == 0xece6f0 && entering != before && entering != open);
    drag_popup_thumb(window, 776, 194, 384);
    CHECK(ui->get_search_expanded() && ui->get_search_query() == "");
    window.dispatch_pointer_move_event(LogicalPosition({400, 127}));
    CHECK(rgb(snapshot(window, 400), 776, 194) == open);
    key("\xef\x9c\x81"); // Down reveals the first row and returns the thumb to the top.
    CHECK(rgb(snapshot(window, 300), 776, 194) != rgb(snapshot(window), 760, 194));
    key("\x1b");
    CHECK(!ui->get_search_expanded());
    const int exiting = rgb(snapshot(window, 20), 490, 190);
    CHECK(exiting != open && exiting != before);
    click(window, {330, 127}); // Reverse a running exit.
    snapshot(window);
    CHECK(rgb(snapshot(window, 500), 490, 190) == open);
    key("O");
    CHECK(rgb(snapshot(window), 490, 190) == open); // Filtering does not replay entry.
    key("L");
    CHECK(ui->get_search_query() == "OL" && ui->get_match_count() == 1);
    key("\xef\x9c\x81"); // Down
    key("\n");
    CHECK(ui->get_page() == "audio" && ui->get_search_query() == "Volume");
    CHECK(!ui->get_search_expanded());
    // The card recenters when switching to the shorter Audio page.
    const auto audio = snapshot(window, 200);
    int top = 0;
    while (top < 300 && rgb(audio, 496, top) != 0xf7f2fa) ++top;
    CHECK(top < 300);
    const float y = top + 106.f;
    click(window, {704, y}); // Clear and keep editing
    snapshot(window);
    CHECK(ui->get_search_query() == "" && ui->get_search_expanded());
    key("z");
    CHECK(ui->get_match_count() == 0);
    key("\x1b");
    CHECK(!ui->get_search_expanded() && ui->get_search_query() == "z");
    click(window, {330, y});
    snapshot(window);
    CHECK(ui->get_search_expanded());
    click(window, {140, 40});
    snapshot(window);
    CHECK(!ui->get_search_expanded());
    click(window, {764, y}); // Limit scope to Audio
    snapshot(window);
    CHECK(!ui->get_global_search() && ui->get_match_count() == 5);
    click(window, {648, y}); // Back to all settings
    snapshot(window);
    CHECK(ui->get_global_search());
    click(window, {330, y});
    key("E");
    key("m");
    snapshot(window, 500);
    click(window, {330, y + 64});
    snapshot(window, 200);
    CHECK(ui->get_page() == "profile" && ui->get_search_query() == "Email");
    CHECK(!ui->get_search_expanded());
    click(window, {48, 240}); // Audio
    snapshot(window, 250);
    click(window, {48, 162});
    snapshot(window, 250);
    CHECK(ui->get_page() == "profile" && !ui->get_global_search());
    CHECK(ui->get_search_query() == "" && ui->get_match_count() == 3);
    CHECK(ui->get_settings() == initial);
    set_reduced_motion(true);
    ui->set_search_scrim(true);
    click(window, {48, 108});
    snapshot(window, 250);
    click(window, {330, 127});
    const auto dimmed = snapshot(window);
    CHECK(ui->get_search_expanded() && rgb(dimmed, 490, 190) == open);
    CHECK(rgb(dimmed, 140, 40) < 0xfef7ff);
    click(window, {140, 40});
    CHECK(rgb(snapshot(window), 140, 40) == 0xfef7ff);
    CHECK(!ui->get_search_expanded());
    set_reduced_motion(false);
    std::cout << "Search passed" << std::endl;
    ui->hide();
}

void test_navigation() {
    auto ui = MainWindow::create();
    ui->set_theme_mode(ThemeMode::Light);
    int saves = 0;
    ui->on_save_changes([&](Settings value) {
        CHECK(value == ui->get_settings());
        ++saves;
    });
    ui->show();
    auto &window = ui->window();
    auto frame = snapshot(window, 250);
    CHECK(ui->get_page() == "home" && !ui->get_rail_expanded());
    // Home's dot, Profile's single digit and Audio's four-character pill.
    CHECK(rgb(frame, 57, 93) == 0xb3261e && rgb(frame, 60, 93) != 0xb3261e);
    CHECK(rgb(frame, 50, 152) == 0xb3261e && rgb(frame, 64, 152) != 0xb3261e);
    CHECK(rgb(frame, 50, 212) == 0xb3261e && rgb(frame, 76, 206) == 0xb3261e);
    CHECK(rgb(frame, 56, 220) != 0xb3261e);
    CHECK(rgb(frame, 30, 102) == 0xe8def8);
    // Reselecting starts a clipped wave without changing the active page.
    click(window, {30, 102});
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    snapshot(window);
    frame = snapshot(window, 32);
    CHECK(rgb(frame, 30, 102) != rgb(frame, 66, 102));
    CHECK(rgb(frame, 18, 102) == 0xfef7ff);
    CHECK(rgb(snapshot(window, 350), 30, 102) == 0xe8def8);
    click(window, {56, 152}); // The badge does not intercept the navigation click.
    CHECK(ui->get_page() == "profile");
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    snapshot(window);
    frame = snapshot(window, 80);
    // The old pill has narrowed and the new one is still fading in.
    CHECK(rgb(frame, 30, 102) == 0xfef7ff);
    CHECK(rgb(frame, 58, 162) != 0xe8def8);
    CHECK(rgb(frame, 58, 162) != 0xfef7ff);
    frame = snapshot(window, 600);
    CHECK(rgb(frame, 30, 162) == 0xe8def8);
    // The label area lies outside the icon-only FAB used on Home.
    CHECK(rgb(frame, 770, 850) == 0xeaddff);
    click(window, {770, 868});
    CHECK(saves == 1 && !ui->get_dialog_open());
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    snapshot(window);
    CHECK(rgb(snapshot(window, 600), 770, 786) == 0xeaddff);
    click(window, {48, 338}); // Disabled More
    CHECK(ui->get_page() == "profile");
    click(window, {48, 36});
    snapshot(window);
    frame = snapshot(window, 80);
    CHECK(rgb(frame, 120, 169) == 0xe8def8);
    CHECK(rgb(frame, 176, 169) == 0xfef7ff);
    frame = snapshot(window, 600);
    CHECK(ui->get_rail_expanded());
    CHECK(rgb(frame, 57, 103) == 0xb3261e);
    CHECK(rgb(frame, 76, 208) == 0xb3261e);
    CHECK(rgb(frame, 176, 172) == 0xe8def8);
    CHECK(rgb(frame, 176, 112) == 0xfef7ff);
    for (int i = 0; i < 3; ++i) {
        window.dispatch_key_press_event("\t");
        window.dispatch_key_release_event("\t");
    }
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(ui->get_page() == "audio");
    CHECK(rgb(snapshot(window, 600), 770, 786) != 0xeaddff);
    click(window, {48, 36});
    CHECK(!ui->get_rail_expanded() && ui->get_page() == "audio");
    snapshot(window, 650);
    set_reduced_motion(true);
    ui->set_page("home");
    ui->set_rail_expanded(true);
    CHECK(rgb(snapshot(window), 176, 112) == 0xe8def8);
    set_reduced_motion(false);
    ui->hide();
}

void test_profile() {
    auto ui = Controls::create();
    ui->set_show_profile(true);
    int proposals = 0;
    slint::SharedString proposed;
    ui->on_proposed([&](slint::SharedString text) {
        proposed = text;
        ++proposals;
    });
    ui->show();
    auto &window = ui->window();
    auto frame = snapshot(window, 200);
    CHECK(rgb(frame, 80, 0) == 0 && rgb(frame, 82, 44) == 0xe2e2e2);
    CHECK(rgb(frame, 237, 44) == 0xe2e2e2 && rgb(frame, 240, 44) == 0);
    CHECK(rgb(frame, 180, 96) == 0x79747e);
    click(window, {220, 124});
    frame = snapshot(window, 160);
    CHECK(rgb(frame, 180, 97) == 0x6750a4);
    auto type_b = [&] {
        window.dispatch_key_press_event("B");
        window.dispatch_key_release_event("B");
    };
    type_b();
    CHECK(proposals == 1 && proposed == "AB" && ui->get_value() == "A");
    // Repeating a rejected edit should still propose AB rather than ABB.
    type_b();
    CHECK(proposals == 2 && proposed == "AB");
    ui->set_read_only(true);
    type_b();
    ui->set_disabled(true);
    ui->set_read_only(false);
    click(window, {220, 124});
    type_b();
    CHECK(proposals == 2);
    ui->set_disabled(false);
    ui->set_invalid(true);
    frame = snapshot(window, 160);
    CHECK(rgb(frame, 180, 151) == 0xb3261e);
    ui->hide();
    std::cout << "Image and TextField passed" << std::endl;
}

void test_audio_controls() {
    auto ui = AudioControls::create();
    auto &window = ui->window();
    int selections = 0, edits = 0;
    float proposed = 0;
    ui->on_select([&](bool selected) { if (selected) ++selections; });
    ui->on_adjust([&](float value) { ++edits; proposed = value; });
    ui->show();
    auto frame = snapshot(window, 200);
    CHECK(rgb(frame, 24, 24) == 0 && rgb(frame, 24, 14) == 0x49454f);
    CHECK(rgb(frame, 113, 84) == 0x6750a4 && rgb(frame, 114, 84) == 0);
    CHECK(rgb(frame, 118, 84) == 0x6750a4 && rgb(frame, 122, 84) == 0);
    CHECK(rgb(frame, 126, 84) == 0xe8def8);
    // The indicator grows from its bottom edge without proposing a new value.
    const LogicalPosition center({120, 84});
    window.dispatch_pointer_move_event(center);
    window.dispatch_pointer_press_event(center, PointerEventButton::Left);
    snapshot(window);
    frame = snapshot(window, 25);
    CHECK(rgb(frame, 120, 18) == 0);
    CHECK(rgb(frame, 120, 54) != 0 && rgb(frame, 120, 54) != 0x322f35);
    CHECK(rgb(snapshot(window, 125), 120, 18) == 0x322f35);
    window.dispatch_pointer_release_event(center, PointerEventButton::Left);
    snapshot(window);
    frame = snapshot(window, 70);
    CHECK(rgb(frame, 120, 18) == 0 && rgb(frame, 120, 54) != 0);
    CHECK(rgb(snapshot(window, 30), 120, 54) == 0);
    set_reduced_motion(true);
    window.dispatch_pointer_press_event(center, PointerEventButton::Left);
    CHECK(rgb(snapshot(window), 120, 18) == 0x322f35);
    window.dispatch_pointer_release_event(center, PointerEventButton::Left);
    CHECK(rgb(snapshot(window), 120, 54) == 0);
    set_reduced_motion(false);
    click(window, {24, 24});
    CHECK(selections == 1 && !ui->get_selected());
    ui->set_selected(true);
    snapshot(window);
    CHECK(rgb(snapshot(window, 200), 24, 24) == 0x6750a4);
    click(window, {24, 24});
    CHECK(selections == 1);
    click(window, {176, 84});
    CHECK(edits == 1 && proposed == 25 && ui->get_value() == 0);
    ui->set_disabled(true);
    ui->set_selected(false);
    ui->set_value(-50);
    frame = snapshot(window, 200);
    CHECK(rgb(frame, 24, 24) == 0 && rgb(frame, 8, 68) != 0);
    click(window, {24, 24});
    click(window, {200, 84});
    CHECK(selections == 1 && edits == 1);
    ui->hide();
}

void test_checkbox() {
    auto ui = Controls::create();
    int requests = 0;
    bool proposed = false;
    ui->on_requested([&](bool next) { ++requests; proposed = next; });
    ui->show();
    auto &window = ui->window();
    auto frame = snapshot(window, 200);
    CHECK(rgb(frame, 136, 95) == 0x49454f && rgb(frame, 136, 97) == 0);
    CHECK(rgb(frame, 127, 104) == 0x49454f && rgb(frame, 144, 104) == 0x49454f);
    const LogicalPosition center({136, 104});
    window.dispatch_pointer_move_event(center);
    snapshot(window);
    const int hover = rgb(snapshot(window, 120), 136, 89);
    CHECK(hover != 0);
    window.dispatch_pointer_press_event(center, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 120), 136, 89) != hover);
    window.dispatch_pointer_release_event(center, PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 120), 136, 89) == hover);
    window.dispatch_pointer_move_event(LogicalPosition({210, 110}));
    snapshot(window);
    CHECK(rgb(snapshot(window, 120), 136, 89) == 0);
    window.dispatch_pointer_move_event(center);
    snapshot(window);
    CHECK(rgb(snapshot(window, 120), 136, 89) == hover);
    CHECK(requests == 1 && proposed && !ui->get_checked());
    ui->set_checked(true);
    snapshot(window);
    frame = snapshot(window, 25);
    CHECK(rgb(frame, 136, 100) != 0x6750a4 && rgb(frame, 136, 100) != 0);
    CHECK(rgb(frame, 140, 101) != 0xffffff);
    frame = snapshot(window, 325);
    CHECK(rgb(frame, 136, 95) == 0x6750a4 && rgb(frame, 136, 105) != 0x6750a4);
    CHECK(rgb(frame, 140, 101) != 0x6750a4);
    click(window, {136, 104});
    CHECK(requests == 2 && !proposed && ui->get_checked());
    ui->set_indeterminate(true);
    snapshot(window);
    frame = snapshot(window, 25);
    // A moving stroke crosses the space between the check and the dash.
    CHECK(rgb(frame, 134, 106) != 0x6750a4 && rgb(frame, 134, 104) != 0xffffff);
    frame = snapshot(window, 325);
    CHECK(rgb(frame, 132, 104) == 0xffffff && rgb(frame, 140, 104) == 0xffffff);
    click(window, {136, 104});
    CHECK(requests == 3 && proposed && ui->get_indeterminate());
    ui->set_invalid(true);
    CHECK(rgb(snapshot(window), 136, 95) == 0xb3261e);
    ui->set_disabled(true);
    click(window, {136, 104});
    CHECK(requests == 3);
    CHECK(rgb(snapshot(window, 120), 136, 95) != 0xb3261e);
    ui->set_checked(false);
    ui->set_indeterminate(false);
    CHECK(rgb(snapshot(window), 136, 104) == 0);
    ui->set_disabled(false);
    ui->set_invalid(false);
    snapshot(window, 150);
    set_reduced_motion(true);
    ui->set_checked(true);
    CHECK(rgb(snapshot(window), 136, 95) == 0x6750a4);
    ui->set_indeterminate(true);
    CHECK(rgb(snapshot(window), 132, 104) == 0xffffff);
    set_reduced_motion(false);
    ui->set_indeterminate(false);
    ui->set_checked(false);
    snapshot(window);
    frame = snapshot(window, 25);
    CHECK(rgb(frame, 136, 100) != 0x6750a4);
    ui->set_checked(true);
    snapshot(window);
    CHECK(rgb(snapshot(window, 350), 136, 95) == 0x6750a4);
    ui->set_checked(false);
    snapshot(window);
    frame = snapshot(window, 150);
    CHECK(rgb(frame, 136, 95) == 0x1d1b20);
    ui->set_indeterminate(true);
    snapshot(window);
    frame = snapshot(window, 50);
    CHECK(rgb(frame, 136, 104) == 0xffffff);
    CHECK(rgb(frame, 136, 106) == 0x6750a4);
    // Reverse while the fill is still growing. The stroke must stay continuous.
    ui->set_checked(true);
    ui->set_indeterminate(false);
    snapshot(window);
    frame = snapshot(window, 25);
    CHECK(rgb(frame, 134, 106) != 0x6750a4 && rgb(frame, 134, 104) != 0xffffff);
    CHECK(rgb(snapshot(window, 325), 140, 101) != 0x6750a4);
    ui->hide();
}

void test_date_picker() {
    using namespace date_picker;
    CHECK(parse("2023-02-29").iso.empty());
    CHECK(parse("1900-02-29").iso.empty());
    CHECK(parse("2000-02-29").iso == "2000-02-29");
    CHECK(parse("2024-02-29").offset == 4);
    CHECK(shift(parse("2024-01-31"), 1, 0).iso == "2024-02-29");
    CHECK(shift(parse("2024-12-31"), 0, 1).iso == "2025-01-01");
    auto ui = DateFixture::create();
    date_picker::bind(ui->global<DateCalendar>());
    int requests = 0;
    ui->on_request([&](slint::SharedString value) { CHECK(value == "2024-02-29"); ++requests; });
    ui->show();
    auto &window = ui->window();
    auto settle = [&] { snapshot(window); snapshot(window, 500); };
    auto open = [&] { settle(); click(window, {80, 48}); settle(); CHECK(ui->get_opened()); };
    auto key = [&](const char *k) { window.dispatch_key_press_event(k); window.dispatch_key_release_event(k); settle(); };
    open();
    key("\xef\x9c\x83"); // Right
    CHECK(ui->get_cursor() == "2024-02-29");
    key("\n");
    CHECK(!ui->get_opened() && requests == 1);
    ui->set_variant(DatePickerVariant::Modal);
    open();
    CHECK(ui->get_draft() == "2024-02-28");
    key("\xef\x9c\x83");
    key("\n");
    CHECK(ui->get_draft() == "2024-02-29" && requests == 1);
    key("\x1b");
    CHECK(!ui->get_opened() && requests == 1);
    ui->set_variant(DatePickerVariant::ModalInput);
    open();
    for (char digit : std::string("2023-02-29")) key(std::string(1, digit).c_str());
    CHECK(ui->get_draft() == "2023-02-29");
    key("\n");
    CHECK(ui->get_opened() && requests == 1);
    key("\x1b");
    open();
    for (char digit : std::string("2024-02-29")) key(std::string(1, digit).c_str());
    CHECK(ui->get_draft() == "2024-02-29");
    click(window, {354, 418}); // Confirm the typed leap day.
    settle();
    CHECK(!ui->get_opened() && requests == 2);
    ui->set_disabled(true);
    settle();
    click(window, {80, 48});
    CHECK(!ui->get_opened());
    ui->hide();
    std::cout << "DatePicker passed" << std::endl;
}

void test_progress_indicator() {
    auto changed = [](const Frame &a, const Frame &b, int y1, int y2) {
        for (int y = y1; y < y2; ++y)
            for (int x = 20; x < 260; ++x)
                if (rgb(a, x, y) != rgb(b, x, y)) return true;
        return false;
    };
    auto ui = ProgressFixture::create();
    ui->global<Theme>().set_system_dark(false);
    ui->global<ProgressGeometry>().on_draw(progress_geometry::draw);
    ui->show();
    auto &window = ui->window();
    // The demo opens with waves enabled. Check motion after any entry transition.
    snapshot(window);
    const auto initial = snapshot(window, 750);
    const auto next = snapshot(window, 250);
    CHECK(changed(initial, next, 20, 30));
    CHECK(changed(initial, next, 44, 92));
    ui->set_wave(false);
    const auto half = snapshot(window);
    CHECK(rgb(half, 80, 22) == 0x6750a4);
    CHECK(rgb(half, 144, 22) == 0xffffff);
    CHECK(rgb(half, 210, 22) == 0xe8def8);
    CHECK(rgb(half, 258, 22) == 0x6750a4);
    CHECK(rgb(half, 58, 64) == 0x6750a4);
    CHECK(rgb(half, 22, 64) == 0xe8def8);
    ui->set_progress(2);
    snapshot(window);
    CHECK(rgb(snapshot(window, 250), 220, 22) == 0xe8def8);
    CHECK(rgb(snapshot(window, 300), 220, 22) == 0x6750a4);
    ui->set_progress(-1);
    snapshot(window);
    CHECK(rgb(snapshot(window, 550), 80, 22) == 0xe8def8);
    ui->set_progress(0.65);
    ui->set_wave(true);
    snapshot(window);
    auto wave = snapshot(window, 750);
    auto later = snapshot(window, 250);
    CHECK(changed(wave, later, 20, 30) && changed(wave, later, 44, 92));
    CHECK(rgb(later, 210, 25) == 0xe8def8);
    ui->set_unknown(true);
    ui->set_wave(false);
    snapshot(window);
    auto busy = snapshot(window, 300);
    later = snapshot(window, 300);
    CHECK(changed(busy, later, 20, 24) && changed(busy, later, 44, 84));
    ui->hide();
    set_reduced_motion(true);
    auto still = ProgressFixture::create();
    still->global<ProgressGeometry>().on_draw(progress_geometry::draw);
    still->set_unknown(true);
    still->show();
    auto fixed = snapshot(still->window());
    CHECK(!changed(fixed, snapshot(still->window(), 750), 20, 92));
    still->hide();
    set_reduced_motion(false);
    std::cout << "ProgressIndicator passed" << std::endl;
}

void test_extended_fab() {
    auto ui = ExtendedFabFixture::create();
    ui->global<Theme>().set_system_dark(false);
    ui->show();
    auto &window = ui->window();
    int commands = 0;
    ui->on_activated([&] { ++commands; });
    snapshot(window);
    const auto expanded = ui->get_target_width();
    CHECK(expanded > 100 && ui->get_target_height() == 56);
    CHECK(rgb(snapshot(window), 24, 44) == 0xeaddff);
    ui->set_expanded(false);
    snapshot(window);
    snapshot(window, 48);
    CHECK(ui->get_target_width() > 56 && ui->get_target_width() < expanded);
    snapshot(window, 600);
    CHECK(ui->get_target_width() == 56);
    click(window, {110, 44});
    CHECK(commands == 0);
    click(window, {44, 44});
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(commands == 2 && !ui->get_expanded());
    ui->set_expanded(true);
    snapshot(window);
    snapshot(window, 136);
    CHECK(ui->get_target_width() > expanded);
    snapshot(window, 600);
    CHECK(ui->get_target_width() == expanded);
    set_reduced_motion(true);
    ui->set_variant(ExtendedFabVariant::Medium);
    ui->set_expanded(false);
    snapshot(window);
    CHECK(ui->get_target_width() == 80 && ui->get_target_height() == 80);
    ui->set_variant(ExtendedFabVariant::Large);
    snapshot(window);
    CHECK(ui->get_target_width() == 96 && ui->get_target_height() == 96);
    ui->set_disabled(true);
    click(window, {64, 64});
    CHECK(commands == 2);
    set_reduced_motion(false);
    ui->hide();
}

void test_floating_action_button() {
    auto ui = FloatingActionButtonFixture::create();
    ui->global<Theme>().set_system_dark(false);
    int activated = 0;
    ui->on_activated([&] { ++activated; });
    ui->show();
    auto &window = ui->window();
    snapshot(window);
    CHECK(ui->get_target_width() == 56);
    CHECK(rgb(snapshot(window, 400), 138, 116) == 0x6750a4);
    click(window, {156, 116});
    CHECK(activated == 1);
    window.dispatch_key_press_event(" ");
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(activated == 2);
    ui->set_shown(false);
    snapshot(window);
    click(window, {156, 116});
    CHECK(activated == 2);
    CHECK(rgb(snapshot(window, 450), 138, 116) == 0xffffff);
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    ui->set_shown(true);
    snapshot(window);
    const auto entering = snapshot(window, 32);
    CHECK(rgb(entering, 138, 116) != 0x6750a4);
    CHECK(rgb(snapshot(window, 400), 138, 116) == 0x6750a4);
    ui->set_variant(FloatingActionButtonVariant::Medium);
    CHECK(ui->get_target_width() == 80);
    ui->set_variant(FloatingActionButtonVariant::Large);
    CHECK(ui->get_target_width() == 96);
    set_reduced_motion(true);
    ui->set_shown(false);
    CHECK(rgb(snapshot(window), 100, 96) == 0xffffff);
    ui->set_shown(true);
    CHECK(rgb(snapshot(window), 100, 96) == 0x6750a4);
    set_reduced_motion(false);
    ui->hide();

    auto app = MainWindow::create();
    app->show();
    auto &host = app->window();
    snapshot(host, 400);
    click(host, {852, 868});
    snapshot(host);
    CHECK(app->get_dialog_open());
    host.dispatch_key_press_event("\x1b");
    host.dispatch_key_release_event("\x1b");
    CHECK(!app->get_dialog_open());
    snapshot(host);
    host.dispatch_key_press_event("\n");
    host.dispatch_key_release_event("\n");
    CHECK(app->get_dialog_open());
    app->hide();
    std::cout << "FloatingActionButton passed" << std::endl;
}

void test_loading_indicator() {
    auto ui = LoadingIndicatorFixture::create();
    ui->global<Theme>().set_system_dark(false);
    ui->global<LoadingIndicatorMotion>().on_path(loading_indicator_path);
    ui->show();
    auto &window = ui->window();
    auto different = [](const Frame &a, const Frame &b) {
        int pixels = 0;
        for (int y = 8; y < 56; ++y)
            for (int x = 8; x < 56; ++x)
                pixels += rgb(a, x, y) != rgb(b, x, y);
        return pixels;
    };
    auto first = snapshot(window);
    CHECK(rgb(first, 32, 32) == 0x6750a4 && rgb(first, 32, 10) == 0xffffff);
    CHECK(different(first, snapshot(window, 220)) > 80);
    for (int i = 0; i < 7; ++i) {
        first = snapshot(window);
        CHECK(different(first, snapshot(window, 650)) > 80);
    }
    ui->set_variant(LoadingIndicatorVariant::Contained);
    const auto contained = snapshot(window);
    CHECK(rgb(contained, 32, 32) == 0x4f378b && rgb(contained, 32, 10) == 0xeaddff);
    CHECK(rgb(contained, 8, 8) == 0xffffff);
    ui->set_active(false);
    CHECK(rgb(snapshot(window), 32, 32) == 0xffffff);
    set_reduced_motion(true);
    ui->set_active(true);
    const auto reduced = snapshot(window);
    CHECK(rgb(reduced, 32, 32) == 0x4f378b);
    CHECK(different(reduced, snapshot(window, 350)) == 0);
    set_reduced_motion(false);
    ui->hide();
    auto gallery = CoverRefreshFixture::create();
    gallery->global<Theme>().set_system_dark(false);
    gallery->global<LoadingIndicatorMotion>().on_path(loading_indicator_path);
    int loads = 0, completed = 0;
    bool success = false;
    gallery->global<CoverLoader>().on_reload([&](slint::Image source) {
        return ++loads <= 5 ? source : slint::Image{};
    });
    gallery->on_completed([&](bool ok) { ++completed; success = ok; });
    gallery->show();
    auto &area = gallery->window();
    snapshot(area);
    const LogicalPosition start({20, 20}), end({20, 92});
    area.dispatch_pointer_move_event(start);
    area.dispatch_pointer_press_event(start, PointerEventButton::Left);
    area.dispatch_pointer_move_event(end);
    area.dispatch_pointer_release_event(end, PointerEventButton::Left);
    CHECK(rgb(snapshot(area), 300, 88) == 0x4f378b);
    for (int i = 0; i < 6; ++i) snapshot(area, 20);
    CHECK(completed == 1 && success && loads == 5);
    click(area, {288, 20});
    snapshot(area, 25);
    CHECK(completed == 2 && !success && loads == 6);
    CHECK(rgb(snapshot(area), 300, 88) != 0x4f378b);
    gallery->hide();
    std::cout << "LoadingIndicator passed" << std::endl;
}

void test_fab_menu() {
    auto ui = FabMenuFixture::create();
    ui->global<Theme>().set_system_dark(false);
    ui->show();
    auto &window = ui->window();
    int requests = 0, actions = 0;
    bool next = false;
    slint::SharedString action;
    ui->on_requested([&](bool value) { ++requests; next = value; });
    ui->on_activated([&](slint::SharedString id) { ++actions; action = id; });
    CHECK(rgb(snapshot(window), 334, 436) == 0xeaddff);
    click(window, {316, 436});
    CHECK(next && requests == 1 && !ui->get_expanded());
    ui->set_expanded(true);
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    snapshot(window);
    snapshot(window, 42);
    const auto opening = snapshot(window, 48);
    CHECK(rgb(opening, 334, 372) != 0xffffff && rgb(opening, 334, 252) == 0xffffff);
    snapshot(window, 150);
    const auto open = snapshot(window, 500);
    CHECK(rgb(open, 334, 436) == 0x6750a4);
    for (int y : {252, 312, 372}) CHECK(rgb(open, 334, y) == 0xeaddff);
    click(window, {300, 372});
    CHECK(!next && requests == 2 && actions == 1 && action == "edit");
    ui->set_expanded(false);
    click(window, {300, 372});
    CHECK(actions == 1);
    set_reduced_motion(true);
    ui->set_size_option(FabMenuSize::Large);
    ui->set_color_option(FabMenuColor::Tertiary);
    snapshot(window);
    click(window, {296, 416});
    CHECK(next && requests == 3);
    ui->set_expanded(true);
    window.dispatch_pointer_move_event(LogicalPosition({10, 10}));
    CHECK(rgb(snapshot(window), 334, 332) == 0xffd8e4);
    window.dispatch_key_press_event("\x1b");
    window.dispatch_key_release_event("\x1b");
    CHECK(!next && requests == 4 && actions == 1);
    set_reduced_motion(false);
    ui->hide();
    std::cout << "FabMenu passed" << std::endl;
}

void test_icon_button() {
    auto ui = IconButtonFixture::create();
    ui->global<Theme>().set_system_dark(false);
    ui->show();
    auto &window = ui->window();
    int commands = 0, requests = 0;
    bool proposed = false;
    ui->on_activated([&] { ++commands; });
    ui->on_requested([&](bool value) { ++requests; proposed = value; });
    // Dark ink on a light surface makes a leaking ripple visible on the white fixture.
    ui->set_toggle(true);
    snapshot(window);
    const LogicalPosition center({24, 24});
    window.dispatch_pointer_move_event(center);
    window.dispatch_pointer_press_event(center, PointerEventButton::Left);
    snapshot(window);
    const auto pressed = snapshot(window, 150);
    CHECK(rgb(pressed, 10, 24) < 0xdadada); // Ripple plus the pressed state layer.
    CHECK(rgb(pressed, 8, 8) != 0xffffff); // The pressed radius has shrunk to 8px.
    for (int x : {4, 43}) {
        for (int y : {4, 43}) CHECK(rgb(pressed, x, y) == 0xffffff);
    }
    window.dispatch_pointer_release_event(center, PointerEventButton::Left);
    snapshot(window);
    const auto released = snapshot(window, 100);
    CHECK(rgb(released, 8, 8) == 0xffffff); // Clip expands back to the circular radius during fade.
    CHECK(requests == 1 && proposed);
    requests = 0;
    ui->set_toggle(false);
    window.dispatch_pointer_move_event(LogicalPosition({100, 100}));
    snapshot(window);
    snapshot(window, 350);
    set_reduced_motion(true);
    CHECK(rgb(snapshot(window), 24, 24) == 0x6750a4);
    CHECK(ui->get_target_width() == 48 && ui->get_target_height() == 48);
    click(window, {2, 24}); // Inside the hit area but outside the visible circle.
    CHECK(commands == 1 && requests == 0);
    ui->set_toggle(true);
    window.dispatch_pointer_move_event(LogicalPosition({100, 100}));
    CHECK(rgb(snapshot(window), 24, 24) == 0xf3edf7);
    click(window, {24, 24});
    CHECK(requests == 1 && proposed && !ui->get_selected());
    ui->set_selected(true);
    CHECK(rgb(snapshot(window), 24, 24) == 0xffffff); // Filled bookmark.
    window.dispatch_key_press_event(" ");
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(requests == 2 && !proposed && commands == 1);
    ui->set_disabled(true);
    click(window, {24, 24});
    CHECK(requests == 2 && commands == 1);
    ui->set_size_option(IconButtonSize::ExtraLarge);
    ui->set_width_option(IconButtonWidth::Wide);
    CHECK(ui->get_target_width() == 184 && ui->get_target_height() == 136);
    set_reduced_motion(false);
    std::cout << "IconButton passed" << std::endl;
    ui->hide();
}

void test_material_controls() {
    auto ui = MaterialControls::create();
    ui->global<Theme>().set_system_dark(false);
    ui->show();
    auto &window = ui->window();
    int actions = 0, requests = 0;
    bool proposed = false;
    ui->on_activated([&] { ++actions; });
    ui->on_requested([&](bool value) { ++requests; proposed = value; });
    set_reduced_motion(true);
    auto frame = snapshot(window);
    CHECK(rgb(frame, 24, 106) == 0xf7f2fa);
    CHECK(rgb(frame, 90, 133) != 0xffffff); // Elevated shadow below the card.
    ui->set_card_variant(CardVariant::Filled);
    frame = snapshot(window);
    CHECK(rgb(frame, 24, 106) == 0xe6e0e9 && rgb(frame, 90, 133) == 0xffffff);
    ui->set_card_variant(CardVariant::Outlined);
    frame = snapshot(window);
    CHECK(rgb(frame, 16, 106) == 0xcac4d0 && rgb(frame, 24, 106) == 0xfef7ff);
    CHECK(rgb(frame, 32, 96) == 0xff0000); // Preserve the inset.

    struct Option { ButtonColor color; int action, off, on; };
    const Option options[] = {
        { ButtonColor::Elevated, 0xf7f2fa, 0xf7f2fa, 0x6750a4 },
        { ButtonColor::Filled, 0x6750a4, 0xf3edf7, 0x6750a4 },
        { ButtonColor::Tonal, 0xe8def8, 0xe8def8, 0x625b71 },
        { ButtonColor::Outlined, 0xffffff, 0xffffff, 0x322f35 },
        { ButtonColor::Text, 0xffffff, 0xffffff, 0xe8def8 },
    };
    for (auto option : options) {
        ui->set_color_option(option.color);
        ui->set_variant(ButtonVariant::Default);
        ui->set_selected(true);
        CHECK(rgb(snapshot(window), 26, 36) == option.action && ui->get_radius() == 20);
        ui->set_variant(ButtonVariant::Toggle);
        CHECK(rgb(snapshot(window), 26, 36) == option.on && ui->get_radius() == 12);
        ui->set_selected(false);
        CHECK(rgb(snapshot(window), 26, 36) == option.off && ui->get_radius() == 20);
    }
    ui->global<Theme>().set_system_dark(true);
    ui->set_color_option(ButtonColor::Tonal);
    ui->set_selected(true);
    frame = snapshot(window);
    CHECK(rgb(frame, 26, 36) == 0xccc2dc && rgb(frame, 16, 106) == 0x49454f);
    ui->set_selected(false);
    click(window, {48, 36});
    CHECK(requests == 1 && proposed && !ui->get_selected() && actions == 0);
    ui->set_selected(true);
    window.dispatch_key_press_event(" ");
    CHECK(ui->get_radius() == 8);
    window.dispatch_key_release_event(" ");
    CHECK(requests == 2 && !proposed && ui->get_selected() && actions == 0);
    ui->set_disabled(true);
    click(window, {48, 36});
    CHECK(requests == 2 && actions == 0);
    set_reduced_motion(false);
    std::cout << "Material button and card variants passed" << std::endl;
    ui->hide();
}

void test_controls() {
    auto ui = Controls::create();
    int requests = 0;
    bool requested = false;
    int activations = 0;
    ui->on_requested([&](bool next) {
        requested = next;
        ++requests;
    });
    ui->on_saved([&] { ++activations; });
    ui->show();
    auto &window = ui->window();
    auto frame = snapshot(window, 200);
    CHECK(frame.width() == 320 && frame.height() == 180);
    CHECK(rgb(frame, 12, 0) == 0xf7f2fa && rgb(frame, 0, 0) == 0);
    CHECK(rgb(frame, 160, 63) == 0xf7f2fa && rgb(frame, 160, 64) == 0);
    CHECK(rgb(frame, 16, 16) == 0xff0000 && rgb(frame, 15, 16) == 0xf7f2fa);
    CHECK(rgb(frame, 16, 37) == 0xf7f2fa && rgb(frame, 16, 38) == 0x0000ff);
    ui->set_compact(true);
    frame = snapshot(window);
    CHECK(rgb(frame, 16, 33) == 0xf7f2fa && rgb(frame, 16, 34) == 0x0000ff);
    ui->set_custom(true);
    CHECK(rgb(snapshot(window), 0, 0) == 0x211f26);
    std::cout << "Card passed" << std::endl;

    CHECK(rgb(frame, 26, 80) == 0x79747e && rgb(frame, 26, 111) == 0x79747e);
    CHECK(rgb(frame, 51, 96) == 0x79747e && rgb(frame, 52, 96) == 0);
    CHECK(rgb(frame, 16, 96) == 0x79747e && rgb(frame, 6, 96) == 0xe6e0e9);
    click(window, {20, 94});
    CHECK(requests == 1 && requested && !ui->get_checked());
    CHECK(rgb(snapshot(window, 160), 14, 94) == 0x79747e);
    ui->set_checked(true);
    snapshot(window);
    frame = snapshot(window, 75);
    CHECK(rgb(frame, 24, 94) != 0x79747e && rgb(frame, 24, 94) != 0xffffff);
    CHECK(rgb(frame, 8, 94) != 0xe6e0e9 && rgb(frame, 8, 94) != 0x6750a4);
    frame = snapshot(window, 75);
    CHECK(rgb(frame, 8, 94) == 0x6750a4 && rgb(frame, 25, 94) == 0xffffff);
    CHECK(rgb(frame, 24, 80) == 0x6750a4);
    // The check crosses the center of the white thumb.
    CHECK(rgb(frame, 36, 96) != 0xffffff && rgb(frame, 36, 89) == 0xffffff);
    click(window, {20, 94});
    CHECK(requests == 2 && !requested && ui->get_checked());
    window.dispatch_key_press_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(requests == 3 && !requested && ui->get_checked());
    ui->set_disabled(true);
    click(window, {20, 94});
    CHECK(requests == 3);
    frame = snapshot(window, 160);
    CHECK(rgb(frame, 8, 94) == 0x332751 || rgb(frame, 8, 94) == 0x342852);
    CHECK(rgb(frame, 34, 94) != rgb(frame, 8, 94));
    CHECK(rgb(frame, 23, 94) == rgb(frame, 8, 94));
    CHECK(rgb(frame, 24, 80) == rgb(frame, 8, 94));
    click(window, {30, 150});
    CHECK(activations == 0);
    frame = snapshot(window, 110);
    CHECK(near_color(rgb(frame, 10, 150), 0x030303)); // On-surface at 10% over black.
    ui->set_disabled(false);
    window.dispatch_pointer_move_event(LogicalPosition({150, 100}));
    snapshot(window);
    frame = snapshot(window, 110);
    CHECK(rgb(frame, 44, 130) == 0x6750a4 && rgb(frame, 44, 169) == 0x6750a4);
    CHECK(rgb(frame, 44, 170) == 0);
    std::cout << "Switch passed" << std::endl;

    const LogicalPosition button({30, 150});
    window.dispatch_pointer_move_event(button);
    snapshot(window);
    frame = snapshot(window, 50);
    const auto hover = rgb(snapshot(window, 50), 10, 150);
    CHECK(rgb(frame, 10, 150) > 0x6750a4 && rgb(frame, 10, 150) < hover);
    CHECK(near_color(hover, 0x735eab)); // White at 8% over primary.
    window.dispatch_pointer_press_event(button, PointerEventButton::Left);
    snapshot(window);
    frame = snapshot(window, 100);
    CHECK(near_color(rgb(frame, 10, 150), 0x7662ad) && rgb(frame, 1, 150) == rgb(frame, 10, 150));
    CHECK(activations == 0);
    window.dispatch_pointer_move_event(LogicalPosition({150, 100}));
    window.dispatch_pointer_release_event(LogicalPosition({150, 100}), PointerEventButton::Left);
    snapshot(window);
    CHECK(rgb(snapshot(window, 110), 10, 150) == 0x6750a4 && activations == 0);
    click(window, {30, 150});
    CHECK(activations == 1);
    window.dispatch_key_press_event(" ");
    window.dispatch_key_press_repeat_event(" ");
    window.dispatch_key_release_event(" ");
    CHECK(activations == 2);
    set_reduced_motion(true);
    ui->set_checked(false);
    window.dispatch_pointer_move_event(LogicalPosition({150, 100}));
    frame = snapshot(window);
    CHECK(rgb(frame, 14, 94) == 0x79747e && rgb(frame, 34, 94) == 0xe6e0e9);
    CHECK(near_color(rgb(frame, 10, 150), 0x7662ad)); // Keyboard focus uses the 10% layer.
    window.dispatch_key_press_event("\n");
    window.dispatch_key_release_event("\n");
    CHECK(activations == 3);
    set_reduced_motion(false);
    std::cout << "Button passed" << std::endl;
    ui->hide();
}

int main(int argc, char **argv) {
    try {
        if (argc == 2 && std::string(argv[1]) == "--date-picker") {
            test_date_picker();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--demos") {
            test_demos();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--lists") {
            test_lists();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--grid-view") {
            test_grid_view();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--scroll-view") {
            test_scroll_view();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--bottom-sheet") {
            test_bottom_sheet();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--loading-indicator") {
            test_loading_indicator();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--split-button") {
            test_split_button();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--fab-menu") {
            test_fab_menu();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--button-group") {
            test_button_group();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--overlay-motion") {
            test_vertical_menu(true);
            test_snackbar(true);
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--vertical-menu") {
            test_vertical_menu(false);
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--progress-indicator") {
            test_progress_indicator();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--extended-fab") {
            test_extended_fab();
            test_navigation();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--floating-action-button") {
            test_floating_action_button();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--exposed-dropdown-menu") {
            test_exposed_dropdown_menu();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--time-picker") {
            test_time_picker();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--scroll-field") {
            test_scroll_field();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--icon-button") {
            test_icon_button();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--carousel") {
            test_carousel();
            return 0;
        }
        if (argc == 2 && std::string(argv[1]) == "--snackbar-timer") {
            test_snackbar_timer();
            return 0;
        }
        // Check the hover delay before any other window starts hover timers.
        test_tooltips();
        test_search();
        test_split_button();
        test_lists();
        test_grid_view();
        test_scroll_view();
        test_button_group();
        test_carousel();
        test_divider();
        test_dialog();
        test_vertical_menu(false);
        test_demos();
        test_date_picker();
        test_bottom_sheet();
        test_exposed_dropdown_menu();
        test_time_picker();
        test_scroll_field();
        test_click_away();
        test_themes();
        test_settings();
        test_badge();
        test_snackbar(false);
        test_profile();
        test_audio_controls();
        test_checkbox();
        test_material_controls();
        test_progress_indicator();
        test_fab_menu();
        test_loading_indicator();
        test_icon_button();
        test_floating_action_button();
        test_controls();
        std::cout << "Settings passed\n";
    } catch (const std::exception &error) {
        std::cerr << error.what() << std::endl;
        return 1;
    }
}
