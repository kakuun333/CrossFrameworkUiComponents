#include "app-window.h"
#include "DatePickerCalendar.h"
#include "LoadingIndicatorPath.h"
#include "SearchFilter.h"
#include "DropdownFilter.h"
#include "ButtonGroupModels.h"
#include "ListModels.h"
#include "ProgressGeometry.h"
#include <chrono>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <vector>
#include <iostream>
#include <string_view>

int main(int argc, char **argv) {
  auto ui = MainWindow::create();
  date_picker::bind(ui->global<DateCalendar>());
  ui->global<LoadingIndicatorMotion>().on_path(loading_indicator_path);
  ui->global<CoverLoader>().on_reload([](slint::Image source) {
    auto path = source.path();
    if (!path) return source; // Embedded assets are immutable.
    std::ifstream file(std::filesystem::u8path(path->data()), std::ios::binary);
    if (!file) return slint::Image{};
    std::vector<uint8_t> bytes(std::istreambuf_iterator<char>(file), {});
    return slint::Image::load_from_data(bytes, "svg");
  });
  ui->global<SearchFilter>().on_matches(filter_search);
  ui->global<DropdownFilter>().on_matches(filter_dropdown);
  ui->global<DropdownFilter>().on_next_enabled(next_dropdown_item);
  bind_button_group_models(ui->global<ButtonGroupModels>());
  bind_list_models(ui->global<ListModels>());
  ui->global<ProgressGeometry>().on_draw(progress_geometry::draw);
  ui->on_save_changes([](const Settings &settings) {
    std::cout << std::boolalpha
              << "Profile name = " << settings.profile_name
              << ", Email = " << settings.email
              << ", SMS = " << settings.sms
              << ", Audio mode = " << (settings.mono ? "Mono" : "Stereo")
              << ", Volume = " << settings.volume << "%"
              << ", Balance = " << settings.balance
              << ", Range = " << settings.range_start << "-" << settings.range_end
              << ", Sleep timer = " << settings.timer_minutes << " min " << settings.timer_seconds << " sec"
              << ", Background Music = " << settings.background_music
              << ", Sound Effects = " << settings.sound_effects
              << ", Notifications = " << settings.notifications
              << ", Developer Mode = " << settings.developer_mode << std::endl;
  });
  if (argc == 2 && std::string_view(argv[1]) == "--smoke-test") {
    slint::Timer::single_shot(std::chrono::milliseconds(100), [ui] {
      ui->invoke_save_changes(ui->get_settings());
      slint::quit_event_loop();
    });
  }
  ui->run();
}
